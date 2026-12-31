import "server-only";
import { eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { generateImage, generateObject, imagePart } from "@/lib/ai/openrouter";
import { ART_STYLE, BRIEFS } from "@/lib/creations/briefs";
import { type DungeonPlan, restoreHandmade } from "@/lib/creations/dungeon";
import type { Kind, Stats } from "@/lib/creations/kinds";
import { parseStats, STATS_SCHEMAS } from "@/lib/creations/stats";
import { db } from "@/lib/db";
import { monsterImages, monsterPrompts, monsters } from "@/lib/db/schema";
import { getCreation, getImageFile, getPantheon, listPromptImageFiles } from "./queries";

const HISTORY_LENGTH = 40;

// The model writes these in order, so the summary comes last to describe what it
// actually decided.
const responseSchema = (kind: Kind) =>
  z.object({
    // Small models often forget the picture when asked only whether to change it.
    // Naming what looks different first makes that choice far more reliable.
    visibleChange: z
      .string()
      .describe(
        `What this message changes about how the ${kind} looks${kind === "monster" ? ", e.g. 'now has purple wings'" : ""}. Everything, for a new ${kind}. If the child says something is wrong with the picture, exactly what to fix and where it is. Empty if it looks the same`,
      ),
    picture: z.object({
      description: z
        .string()
        .describe("Everything visible in the picture, including visibleChange"),
      startOver: z
        .boolean()
        .describe("true to ignore the old picture and paint from nothing"),
    }),
    name: z.string().min(1).nullable().describe("The new name, or null to keep it"),
    biography: z
      .string()
      .min(1)
      .nullable()
      .describe("The complete new biography, or null to keep it"),
    stats: (STATS_SCHEMAS[kind] as z.ZodType<Stats>)
      .nullable()
      .describe("The complete new stats, or null to keep them"),
    summary: z
      .string()
      .min(1)
      .describe("One to three short sentences telling the child what changed"),
  });

function instructions(kind: Kind) {
  const brief = BRIEFS[kind];
  return `You help a child invent ${brief.invents}. Each message is typed or dictated by the child, so expect speech recognition mistakes and work out what they meant.

Decide what each message changes: the ${kind}'s name, biography, stats, picture, or several of them. Change only what the message calls for and return null for the rest, or an empty visibleChange if it looks the same. Changes should stay consistent: ${brief.consistency}.

The name, biography and stats may have been edited by hand since the conversation. What <${kind}> says is always right, so never change them back to match older messages, and keep hand-written details when you rewrite the biography.

For a new ${kind}, fill in everything from whatever the child gives you, inventing the rest around their idea. Their ideas always win over yours. If a message is a question or only chat, answer it in the summary and change nothing.

If the ${kind} has a picture, the newest finished one comes with the child's message, labelled as the current picture. It is what the child is looking at. When they ask for a change or say something is wrong, find that part in the picture and work out what has to look different. The painter makes mistakes, so where the picture doesn't match the old description, believe the picture about what is there now, and don't tell the child something is already right if the picture shows it isn't. Never change its looks just because you noticed a mistake the child didn't mention.

The child may also attach pictures of their own, such as a drawing, a toy or a photo, for the ${kind} to look like. Look closely at them and carry their shapes, colours and markings into the picture description. If the ${kind} is new, base the rest on them too. The child's words say which parts to use.

- summary: speak to the child, warmly and in simple words. Say what you changed. Don't say the picture is finished, because it is painted after you reply.
- biography: ${brief.story} Exciting or a bit spooky is fine; gore and cruelty are not.
- stats: ${brief.stats}
- visibleChange: fill this in for any change to its looks, such as colour, size, parts or decoration. Leave it empty for a question, a rename, or a change only to stats or story.
- picture description: ${brief.look}. Describe how it should look once the change is made, being specific about the parts that change: their number, position, size, shape and colour. Describe all of it, not just the change, and nothing that isn't visible. It will be painted like the art in a Dungeons & Dragons rulebook, so describe a serious, believable fantasy subject, frightening if that suits it, without graphic gore. Never call it child-friendly, cute, cartoonish or an illustration, and drop words like that from the old description, unless the child asks for that look.`;
}

/**
 * Works out what a stored prompt changes and saves the result.
 * Returns the summary, and the picture to paint if there is one.
 */
export async function respondToPrompt(
  monsterId: string,
  promptId: string,
): Promise<{ summary: string; imageId?: string }> {
  const monster = await getCreation(monsterId);
  const prompt = monster?.prompts.find(({ id }) => id === promptId);
  if (!monster || prompt?.participant !== "user") {
    throw new Error("No such prompt");
  }
  const existing = monster.prompts.find(({ replyTo }) => replyTo === promptId);
  if (existing) return { summary: existing.text };

  const answered = new Set(monster.prompts.map(({ replyTo }) => replyTo));
  const history = monster.prompts
    .filter(({ id, participant }) => participant === "system" || answered.has(id))
    .slice(-HISTORY_LENGTH);
  const attachments = await listPromptImageFiles(promptId);
  const currentImage = monster.images.findLast(({ status }) => status === "ready");
  const currentFile = currentImage && (await getImageFile(currentImage.id));

  const { kind } = monster;
  const pantheon = kind === "dungeon" ? await getPantheon() : undefined;
  const names = (creations: { name: string }[]) => creations.map(({ name }) => name);
  const response = await generateObject({
    name: `${kind}_changes`,
    schema: responseSchema(kind),
    messages: [
      { role: "system", content: instructions(kind) },
      ...history.map(({ participant, text }) => ({
        role: participant === "user" ? ("user" as const) : ("assistant" as const),
        content: text,
      })),
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `<${kind}>${JSON.stringify({
              name: monster.name,
              biography: monster.biography,
              stats: monster.stats,
              // The newest description, even if that picture is still being painted.
              picture: monster.images.at(-1)?.description ?? null,
            })}</${kind}>${
              pantheon
                ? `\n\n<pantheon>${JSON.stringify({
                    monsters: names(pantheon.monster),
                    weapons: names(pantheon.weapon),
                  })}</pantheon>`
                : ""
            }\n\n${prompt.text}`,
          },
          ...(currentFile
            ? [
                { type: "text" as const, text: `The current picture of the ${kind}:` },
                imagePart(currentFile),
              ]
            : []),
          ...(attachments.length > 0
            ? [
                { type: "text" as const, text: "Pictures the child attached:" },
                ...attachments.map(imagePart),
              ]
            : []),
        ],
      },
    ],
  });

  // Small models sometimes write line breaks as a literal backslash and n.
  const biography = response.biography?.replace(/(\\n)+/g, "\n\n");

  const stats =
    pantheon && response.stats
      ? restoreHandmade(
          response.stats as DungeonPlan,
          monster.stats as DungeonPlan | null,
          pantheon,
        )
      : response.stats;

  return db.transaction(async (tx) => {
    const [reply] = await tx
      .insert(monsterPrompts)
      .values({
        monsterId,
        participant: "system",
        text: response.summary,
        replyTo: promptId,
      })
      .onConflictDoNothing({ target: monsterPrompts.replyTo })
      .returning();
    if (!reply) {
      // Another attempt at this prompt finished first, so keep its changes.
      const [winner] = await tx
        .select()
        .from(monsterPrompts)
        .where(eq(monsterPrompts.replyTo, promptId));
      return { summary: winner.text };
    }

    await tx
      .update(monsters)
      .set({
        name: response.name ?? undefined,
        biography,
        stats: stats ? parseStats(kind, stats) : undefined,
        updatedAt: new Date(),
      })
      .where(eq(monsters.id, monsterId));

    // A first picture and attached pictures always need painting, even if the
    // model forgets to ask.
    const { picture } = response;
    const isFirst = monster.images.length === 0 && response.biography !== null;
    const description =
      isFirst || attachments.length > 0 || response.visibleChange.trim()
        ? picture.description.trim() || response.biography || prompt.text
        : null;
    if (!description) return { summary: response.summary };
    const [image] = await tx
      .insert(monsterImages)
      .values({
        monsterId,
        promptId,
        description,
        // Looked up again, as it may have been deleted while the AI was thinking.
        editOf:
          picture.startOver || !currentImage
            ? undefined
            : sql`(select id from monster_images where id = ${currentImage.id})`,
      })
      .returning({ id: monsterImages.id });
    return { summary: response.summary, imageId: image.id };
  });
}

/** Paints a pending picture. Failures are recorded, never thrown. */
export async function paintImage(id: string) {
  try {
    const [image] = await db
      .select({
        description: monsterImages.description,
        editOf: monsterImages.editOf,
        promptId: monsterImages.promptId,
        kind: monsters.kind,
        request: monsterPrompts.text,
      })
      .from(monsterImages)
      .innerJoin(monsters, eq(monsters.id, monsterImages.monsterId))
      .leftJoin(monsterPrompts, eq(monsterPrompts.id, monsterImages.promptId))
      .where(eq(monsterImages.id, id));
    const { fresh, subject, framing } = BRIEFS[image.kind].painting;
    const current = image.editOf ? await getImageFile(image.editOf) : undefined;
    const attachments = image.promptId
      ? await listPromptImageFiles(image.promptId)
      : [];

    const file = await generateImage(
      [
        current
          ? `Update the first picture, which shows a ${subject}. Keep its design, colours and pose except where the description differs, but always use the art style below, even if the picture is in another style.`
          : fresh,
        ART_STYLE,
        attachments.length > 0 &&
          `${current ? "The other pictures show" : "The pictures attached show"} what the ${subject} should look like. Closely match the shapes, colours, markings and features in them, but paint them in the illustration's own style and don't copy their background.`,
        current &&
          image.request &&
          `This update was asked for with the message below. Make the changes to its looks that the message asks for clear and complete, even if that means repainting part of the picture. Ignore anything in it that isn't about looks, and never paint its words.\n<message>${image.request}</message>`,
        `The ${subject}${current ? " after the update" : ""}: ${image.description}`,
        `${framing} Frightening is fine, but no graphic gore. No text, borders or watermarks.`,
      ]
        .filter(Boolean)
        .join("\n\n"),
      current ? [current, ...attachments] : attachments,
    );
    await db
      .update(monsterImages)
      .set({ ...file, status: "ready" })
      .where(eq(monsterImages.id, id));
  } catch (error) {
    console.error(`Couldn't paint picture ${id}:`, error);
    await db
      .update(monsterImages)
      .set({ status: "failed" })
      .where(eq(monsterImages.id, id));
  }
}

/** Marks a monster's newest picture to be painted again, if it needs it. */
export async function restartImage(monsterId: string) {
  const newest = (await getCreation(monsterId))?.images.at(-1);
  if (newest?.status !== "failed") return undefined;
  const [image] = await db
    .update(monsterImages)
    .set({ status: "pending", startedAt: new Date() })
    .where(eq(monsterImages.id, newest.id))
    .returning({ id: monsterImages.id });
  return image?.id;
}

/** Chooses the picture that stands for a creation, if it's one of its own. */
export async function chooseDefaultImage(monsterId: string, imageId: string) {
  const images = (await getCreation(monsterId))?.images ?? [];
  if (!images.some(({ id, status }) => id === imageId && status === "ready")) {
    throw new Error("No such picture");
  }
  await db
    .update(monsters)
    .set({ defaultImageId: imageId, updatedAt: new Date() })
    .where(eq(monsters.id, monsterId));
}

/** Permanently deletes a picture, if the monster has it. */
export async function deleteImage(monsterId: string, imageId: string) {
  const images = (await getCreation(monsterId))?.images ?? [];
  const index = images.findIndex(({ id }) => id === imageId);
  if (index === -1) return;
  // Older failures are hidden, but one would show up if it became the newest.
  const failures = images
    .slice(0, index)
    .filter(({ status }) => status === "failed");
  await db.delete(monsterImages).where(
    inArray(
      monsterImages.id,
      [images[index], ...failures].map(({ id }) => id),
    ),
  );
}
