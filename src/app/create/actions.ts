"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { AIError } from "@/lib/ai/openrouter";
import type { SendResult } from "@/lib/components/chat";
import { db } from "@/lib/db";
import { monsterPrompts, monsters, promptImages } from "@/lib/db/schema";
import { MAX_PICTURES } from "@/lib/pictures";
import {
  deleteImage,
  paintImage,
  respondToPrompt,
  restartImage,
} from "@/lib/monsters/respond";
import { type MonsterDetails, monsterDetailsSchema } from "@/lib/monsters/details";
import { type MonsterStats, monsterStatsSchema } from "@/lib/monsters/stats";

// Server actions are public endpoints, so the arguments can be anything.
const messageSchema = z.object({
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
 * creates the monster. Pass `promptId` to retry a message that was stored,
 * along with any pictures.
 */
export async function sendMessage(
  monsterId: string,
  text: string,
  promptId?: string,
  pictures: File[] = [],
): Promise<SendResult> {
  const input = messageSchema.safeParse({ monsterId, text, promptId, pictures });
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
    // Painting is slow, so it carries on after the reply has been sent.
    if (imageId) after(() => paintImage(imageId));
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

async function storePrompt({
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
    await tx.insert(monsters).values({ id: monsterId }).onConflictDoNothing();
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
  const imageId = await restartImage(z.uuid().parse(monsterId));
  if (imageId) after(() => paintImage(imageId));
}

/** Permanently deletes one of a monster's pictures. */
export async function deletePicture(monsterId: string, imageId: string) {
  await deleteImage(z.uuid().parse(monsterId), z.uuid().parse(imageId));
  refresh();
}

/** Replaces a monster's name or biography with one edited by hand. */
export async function saveDetails(monsterId: string, details: MonsterDetails) {
  await db
    .update(monsters)
    .set({ ...monsterDetailsSchema.parse(details), updatedAt: new Date() })
    .where(eq(monsters.id, z.uuid().parse(monsterId)));
  refresh();
}

/** Replaces a monster's stats with ones edited by hand. */
export async function saveStats(monsterId: string, stats: MonsterStats) {
  await db
    .update(monsters)
    .set({ stats: monsterStatsSchema.parse(stats), updatedAt: new Date() })
    .where(eq(monsters.id, z.uuid().parse(monsterId)));
  refresh();
}
