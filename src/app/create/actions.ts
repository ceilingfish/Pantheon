"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireAccess } from "@/lib/access/require-access";
import { AIError } from "@/lib/ai/openrouter";
import type { SendResult } from "@/lib/components/chat";
import { type Kind, kindSchema, type Stats } from "@/lib/creations/kinds";
import { parseStats } from "@/lib/creations/stats";
import { db } from "@/lib/db";
import { monsterPrompts, monsters, promptImages } from "@/lib/db/schema";
import { MAX_PICTURES } from "@/lib/pictures";
import { claimIcons, drawIcons } from "@/lib/monsters/icons";
import {
  chooseDefaultImage,
  deleteImage,
  paintImage,
  respondToPrompt,
  restartImage,
} from "@/lib/monsters/respond";
import { type MonsterDetails, monsterDetailsSchema } from "@/lib/monsters/details";

// Server actions are public endpoints, so the arguments can be anything.
const messageSchema = z.object({
  kind: kindSchema,
  monsterId: z.uuid(),
  text: z.string().trim().min(1).max(4000),
  promptId: z.uuid().optional(),
  // The browser shrinks pictures to JPEGs well below this size.
  pictures: z
    .array(z.file().min(1).max(2_000_000).mime("image/jpeg"))
    .max(MAX_PICTURES),
});

/**
 * Stores a message and applies the changes it asks for. The first message
 * stores the creation. Pass `promptId` to retry a message that was stored,
 * along with any pictures.
 */
export async function sendMessage(
  kind: Kind,
  monsterId: string,
  text: string,
  promptId?: string,
  pictures: File[] = [],
): Promise<SendResult> {
  await requireAccess();
  const input = messageSchema.safeParse({ kind, monsterId, text, promptId, pictures });
  if (!input.success) {
    return { ok: false, error: "That message is empty, or too big to send." };
  }

  let storedId: string | undefined;
  try {
    storedId = await storePrompt(input.data);
    const { summary, imageId } = await respondToPrompt(
      input.data.monsterId,
      storedId,
    );
    if (imageId) paintLater(input.data.monsterId, imageId);
    await updateIcons(input.data.monsterId);
    return { ok: true, reply: summary };
  } catch (error) {
    console.error("Couldn't respond to a message:", error);
    return {
      ok: false,
      promptId: storedId,
      error: error instanceof AIError ? error.message : "Something went wrong.",
    };
  }
}

/** Painting is slow, so it carries on after the reply has been sent. */
function paintLater(monsterId: string, imageId: string) {
  after(async () => {
    await paintImage(imageId);
    await drawIcons(await claimIcons(monsterId));
  });
}

/** Has icons drawn for a creation, or those in a dungeon, that need new ones. */
async function updateIcons(creationId: string) {
  const claimed = await claimIcons(creationId);
  if (claimed.length > 0) after(() => drawIcons(claimed));
}

/** Makes sure a creation has an icon, when it is put in a dungeon. */
export async function prepareIcon(monsterId: string) {
  await requireAccess();
  await updateIcons(z.uuid().parse(monsterId));
  refresh();
}

async function storePrompt({
  kind,
  monsterId,
  text,
  promptId,
  pictures,
}: z.infer<typeof messageSchema>) {
  if (promptId) {
    const [stored] = await db
      .select({ id: monsterPrompts.id })
      .from(monsterPrompts)
      .where(
        and(
          eq(monsterPrompts.id, promptId),
          eq(monsterPrompts.monsterId, monsterId),
        ),
      );
    if (!stored) throw new Error("No such prompt");
    return stored.id;
  }
  const files = await Promise.all(
    pictures.map(async (picture, position) => ({
      position,
      mediaType: picture.type,
      data: Buffer.from(await picture.arrayBuffer()),
    })),
  );
  return db.transaction(async (tx) => {
    await tx.insert(monsters).values({ id: monsterId, kind }).onConflictDoNothing();
    const [stored] = await tx
      .insert(monsterPrompts)
      .values({ monsterId, participant: "user", text })
      .returning({ id: monsterPrompts.id });
    if (files.length > 0) {
      await tx
        .insert(promptImages)
        .values(files.map((file) => ({ ...file, promptId: stored.id })));
    }
    return stored.id;
  });
}

/** Tries again to paint a monster's newest picture after it failed. */
export async function repaint(monsterId: string) {
  await requireAccess();
  const imageId = await restartImage(z.uuid().parse(monsterId));
  if (imageId) paintLater(monsterId, imageId);
}

/** Makes one of a creation's pictures its default, which its icon is drawn from. */
export async function setDefaultPicture(monsterId: string, imageId: string) {
  await requireAccess();
  await chooseDefaultImage(z.uuid().parse(monsterId), z.uuid().parse(imageId));
  await updateIcons(monsterId);
  refresh();
}

/** Permanently deletes one of a monster's pictures. */
export async function deletePicture(monsterId: string, imageId: string) {
  await requireAccess();
  await deleteImage(z.uuid().parse(monsterId), z.uuid().parse(imageId));
  await updateIcons(monsterId);
  refresh();
}

/** Replaces a monster's name or biography with one edited by hand. */
export async function saveDetails(monsterId: string, details: MonsterDetails) {
  await requireAccess();
  await db
    .update(monsters)
    .set({ ...monsterDetailsSchema.parse(details), updatedAt: new Date() })
    .where(eq(monsters.id, z.uuid().parse(monsterId)));
  await updateIcons(monsterId);
  refresh();
}

/** Replaces a creation's stats with ones edited by hand. */
export async function saveStats(monsterId: string, stats: Stats) {
  await requireAccess();
  const thisOne = eq(monsters.id, z.uuid().parse(monsterId));
  const [stored] = await db.select({ kind: monsters.kind }).from(monsters).where(thisOne);
  if (!stored) throw new Error("No such creation");
  await db
    .update(monsters)
    .set({ stats: parseStats(stored.kind, stats), updatedAt: new Date() })
    .where(thisOne);
  await updateIcons(monsterId);
  refresh();
}
