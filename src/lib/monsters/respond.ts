import "server-only";
import { eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { generateImage, generateObject, imagePart } from "@/lib/ai/openrouter";
import { db } from "@/lib/db";
import { monsterImages, monsterPrompts, monsters } from "@/lib/db/schema";
import { getImageFile, getMonster, listPromptImageFiles } from "./queries";
import { monsterStatsSchema } from "./stats";

const HISTORY_LENGTH = 40;

// The model writes these in order, so the summary comes last to describe what it
// actually decided.
const responseSchema = z.object({
  // Small models often forget the picture when asked only whether to change it.
  // Naming what looks different first makes that choice far more reliable.
  visibleChange: z
    .string()
    .describe(
      "What this message changes about how the monster looks, e.g. 'now has purple wings'. Everything, for a new monster. Empty if it looks the same",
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
  stats: monsterStatsSchema
    .nullable()
    .describe("The complete new stat block, or null to keep it"),
  summary: z
    .string()
    .min(1)
    .describe("One to three short sentences telling the child what changed"),
});

const INSTRUCTIONS = `You help a child invent monsters for Dungeons & Dragons. Each message is typed or dictated by the child, so expect speech recognition mistakes and work out what they meant.

Decide what each message changes: the monster's name, biography, stats, picture, or several of them. Change only what the message calls for and return null for the rest, or an empty visibleChange if it looks the same. Changes should stay consistent: a monster that gains wings needs a new picture and a flying speed.

The name, biography and stats may have been edited by hand since the conversation. What <monster> says is always right, so never change them back to match older messages, and keep hand-written details when you rewrite the biography.

For a new monster, fill in everything from whatever the child gives you, inventing the rest around their idea. Their ideas always win over yours. If a message is a question or only chat, answer it in the summary and change nothing.

The child may attach pictures, such as a drawing, a toy or an animal, for the monster to look like. Look closely at them and carry their shapes, colours and markings into the picture description. If the monster is new, base the rest on them too. The child's words say which parts to use.

- summary: speak to the child, warmly and in simple words. Say what you changed. Don't say the picture is finished, because it is painted after you reply.
- biography: two or three short paragraphs a child can enjoy hearing read aloud. Exciting or a bit spooky is fine; gore and cruelty are not.
- stats: a complete, balanced fifth edition stat block that a Dungeon Master can run as written. Hit points, attack bonuses, damage and save DCs should suit the challenge rating. If the child asks for something overpowered, give it to them. When you change some stats, copy the others exactly.
  - Speeds are slow: 20 ft. is normal, and 30 ft. is the most for any way of moving, flying included. Go faster only if the child asks for a fast monster.
  - Get the arithmetic right:
    - ability modifier = (score - 10) / 2, rounded down
    - attack bonus = proficiency bonus + Strength or Dexterity modifier; damage adds the same modifier
    - save DC = 8 + proficiency bonus + ability modifier
    - hitDice = number of dice, die for its size (Tiny d4, Small d6, Medium d8, Large d10, Huge d12, Gargantuan d20), plus Constitution modifier x number of dice; hitPoints is the average of that
- visibleChange: fill this in for any change to its looks, such as colour, size, body parts or clothes. Leave it empty for a question, a rename, or a change only to stats or story.
- picture description: describe the monster's whole appearance, pose and setting, not just the change, and nothing that isn't visible. Keep it suitable for a child.`;

/**
 * Works out what a stored prompt changes and saves the result.
 * Returns the summary, and the picture to paint if there is one.
 */
export async function respondToPrompt(
  monsterId: string,
  promptId: string,
): Promise<{ summary: string; imageId?: string }> {
  const monster = await getMonster(monsterId);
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

  const response = await generateObject({
    name: "monster_changes",
    schema: responseSchema,
    messages: [
      { role: "system", content: INSTRUCTIONS },
      ...history.map(({ participant, text }) => ({
        role: participant === "user" ? ("user" as const) : ("assistant" as const),
        content: text,
      })),
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `<monster>${JSON.stringify({
              name: monster.name,
              biography: monster.biography,
              stats: monster.stats,
              // The newest description, even if that picture is still being painted.
              picture: monster.images.at(-1)?.description ?? null,
            })}</monster>\n\n${prompt.text}`,
          },
          ...attachments.map(imagePart),
        ],
      },
    ],
  });

  // Small models sometimes write line breaks as a literal backslash and n.
  const biography = response.biography?.replace(/(\\n)+/g, "\n\n");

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
        stats: response.stats ?? undefined,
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
      })
      .from(monsterImages)
      .where(eq(monsterImages.id, id));
    const current = image.editOf ? await getImageFile(image.editOf) : undefined;
    const attachments = image.promptId
      ? await listPromptImageFiles(image.promptId)
      : [];

    const file = await generateImage(
      [
        current
          ? "Update the first picture, which shows a monster. Keep its style and everything the description doesn't change."
          : "A richly coloured storybook fantasy illustration of a monster.",
        attachments.length > 0 &&
          `${current ? "The other pictures show" : "The pictures attached show"} what the monster should look like. Closely match the shapes, colours, markings and features in them, but paint them in the illustration's own style and don't copy their background.`,
        `The monster: ${image.description}`,
        "Show the whole monster, centred. Suitable for a young child: no gore. No text, borders or watermarks.",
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
  const newest = (await getMonster(monsterId))?.images.at(-1);
  if (newest?.status !== "failed") return undefined;
  const [image] = await db
    .update(monsterImages)
    .set({ status: "pending", startedAt: new Date() })
    .where(eq(monsterImages.id, newest.id))
    .returning({ id: monsterImages.id });
  return image?.id;
}

/** Permanently deletes a picture, if the monster has it. */
export async function deleteImage(monsterId: string, imageId: string) {
  const images = (await getMonster(monsterId))?.images ?? [];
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
