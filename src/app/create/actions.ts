"use server";

import { and, eq } from "drizzle-orm";
import { after } from "next/server";
import { z } from "zod";
import { AIError } from "@/lib/ai/openrouter";
import type { SendResult } from "@/lib/components/chat";
import { db } from "@/lib/db";
import { monsterPrompts, monsters } from "@/lib/db/schema";
import { paintImage, respondToPrompt, restartImage } from "@/lib/monsters/respond";

// Server actions are public endpoints, so the arguments can be anything.
const messageSchema = z.object({
  monsterId: z.uuid(),
  text: z.string().trim().min(1).max(4000),
  promptId: z.uuid().optional(),
});

/**
 * Stores a message and applies the changes it asks for. The first message
 * creates the monster. Pass `promptId` to retry a message that was stored.
 */
export async function sendMessage(
  monsterId: string,
  text: string,
  promptId?: string,
): Promise<SendResult> {
  const input = messageSchema.safeParse({ monsterId, text, promptId });
  if (!input.success) {
    return { ok: false, error: "That message is empty or too long." };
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
  return db.transaction(async (tx) => {
    await tx.insert(monsters).values({ id: monsterId }).onConflictDoNothing();
    const [stored] = await tx
      .insert(monsterPrompts)
      .values({ monsterId, participant: "user", text })
      .returning({ id: monsterPrompts.id });
    return stored.id;
  });
}

/** Tries again to paint a monster's newest picture after it failed. */
export async function repaint(monsterId: string) {
  const imageId = await restartImage(z.uuid().parse(monsterId));
  if (imageId) after(() => paintImage(imageId));
}
