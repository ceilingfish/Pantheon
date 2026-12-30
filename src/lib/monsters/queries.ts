import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/lib/db";
import {
  monsterImages,
  monsterPrompts,
  monsters,
  promptImages,
} from "@/lib/db/schema";

/** Longer than painting can take, so anything older was cut off. */
const PAINTING_LIMIT = sql`interval '5 minutes'`;

export async function listMonsters() {
  await connection();
  const latestImage = db
    .selectDistinctOn([monsterImages.monsterId], {
      id: monsterImages.id,
      monsterId: monsterImages.monsterId,
    })
    .from(monsterImages)
    .where(eq(monsterImages.status, "ready"))
    .orderBy(monsterImages.monsterId, desc(monsterImages.createdAt))
    .as("latest_image");

  return db
    .select({
      id: monsters.id,
      name: monsters.name,
      stats: monsters.stats,
      imageId: latestImage.id,
    })
    .from(monsters)
    .leftJoin(latestImage, eq(latestImage.monsterId, monsters.id))
    .orderBy(desc(monsters.updatedAt));
}

export async function getMonster(id: string) {
  await connection();
  const [[monster], prompts, images, attachments] = await Promise.all([
    db.select().from(monsters).where(eq(monsters.id, id)),
    db
      .select()
      .from(monsterPrompts)
      .where(eq(monsterPrompts.monsterId, id))
      .orderBy(asc(monsterPrompts.createdAt)),
    db
      .select({
        id: monsterImages.id,
        description: monsterImages.description,
        status: sql<"pending" | "ready" | "failed">`case
          when ${monsterImages.status} = 'pending'
            and ${monsterImages.startedAt} < now() - ${PAINTING_LIMIT}
          then 'failed' else ${monsterImages.status}::text end`,
      })
      .from(monsterImages)
      .where(eq(monsterImages.monsterId, id))
      .orderBy(asc(monsterImages.createdAt)),
    db
      .select({ id: promptImages.id, promptId: promptImages.promptId })
      .from(promptImages)
      .innerJoin(monsterPrompts, eq(monsterPrompts.id, promptImages.promptId))
      .where(eq(monsterPrompts.monsterId, id))
      .orderBy(asc(promptImages.position)),
  ]);
  return (
    monster && {
      ...monster,
      images,
      prompts: prompts.map((prompt) => ({
        ...prompt,
        imageIds: attachments
          .filter(({ promptId }) => promptId === prompt.id)
          .map(({ id }) => id),
      })),
    }
  );
}

export type MonsterImage = NonNullable<
  Awaited<ReturnType<typeof getMonster>>
>["images"][number];

export async function getImageFile(id: string) {
  const [image] = await db
    .select({ data: monsterImages.data, mediaType: monsterImages.mediaType })
    .from(monsterImages)
    .where(and(eq(monsterImages.id, id), eq(monsterImages.status, "ready")));
  if (!image?.data || !image.mediaType) return undefined;
  return { data: image.data, mediaType: image.mediaType };
}

const promptImageFile = {
  data: promptImages.data,
  mediaType: promptImages.mediaType,
};

export async function getPromptImageFile(id: string) {
  const [image] = await db
    .select(promptImageFile)
    .from(promptImages)
    .where(eq(promptImages.id, id));
  return image;
}

/** The pictures attached to a prompt, in the order they were added. */
export function listPromptImageFiles(promptId: string) {
  return db
    .select(promptImageFile)
    .from(promptImages)
    .where(eq(promptImages.promptId, promptId))
    .orderBy(asc(promptImages.position));
}
