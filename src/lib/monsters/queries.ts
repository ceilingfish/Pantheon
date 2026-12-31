import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { connection } from "next/server";
import { db } from "@/lib/db";
import {
  monsterImages,
  monsterPrompts,
  monsters,
  promptImages,
} from "@/lib/db/schema";
import { type DungeonPlan, type Pantheon, tidyDungeon } from "@/lib/creations/dungeon";
import type { Kind, KindWithStats } from "@/lib/creations/kinds";

/** Longer than painting can take, so anything older was cut off. */
const PAINTING_LIMIT = sql`interval '5 minutes'`;
export const isCutOff = (startedAt: AnyPgColumn) =>
  sql<boolean>`${startedAt} < now() - ${PAINTING_LIMIT}`;

/** Puts a creation's default picture first: the one chosen, or else the newest. */
export const defaultFirst = [
  sql`${monsterImages.id} = ${monsters.defaultImageId} desc nulls last`,
  desc(monsterImages.createdAt),
];

export async function listCreations(kind: Kind) {
  await connection();
  const defaultImage = db
    .selectDistinctOn([monsterImages.monsterId], {
      id: monsterImages.id,
      monsterId: monsterImages.monsterId,
    })
    .from(monsterImages)
    .innerJoin(monsters, eq(monsters.id, monsterImages.monsterId))
    .where(eq(monsterImages.status, "ready"))
    .orderBy(monsterImages.monsterId, ...defaultFirst)
    .as("default_image");

  const creations = await db
    .select({
      id: monsters.id,
      kind: monsters.kind,
      name: monsters.name,
      stats: monsters.stats,
      imageId: defaultImage.id,
    })
    .from(monsters)
    .leftJoin(defaultImage, eq(defaultImage.monsterId, monsters.id))
    .where(eq(monsters.kind, kind))
    .orderBy(desc(monsters.updatedAt));
  return creations.map(withStats);
}

/**
 * Stats are checked against the kind when they're saved, so they match it.
 * Dungeons are tidied too, which updates any stored in an older form.
 */
const withStats = <T extends { kind: Kind; stats: unknown }>(creation: T) =>
  ({
    ...creation,
    stats:
      creation.kind === "dungeon" && creation.stats
        ? tidyDungeon(creation.stats as DungeonPlan)
        : creation.stats,
  }) as Omit<T, "kind" | "stats"> & KindWithStats;

/** Everything that can be put in a dungeon, with their icons. */
export async function getPantheon(): Promise<Pantheon> {
  await connection();
  const [creations, icons] = await Promise.all([
    db
      .select({ id: monsters.id, kind: monsters.kind, name: monsters.name })
      .from(monsters)
      .where(and(inArray(monsters.kind, ["monster", "weapon"]), isNotNull(monsters.name)))
      .orderBy(asc(monsters.name)),
    db
      .select({
        id: monsterImages.id,
        monsterId: monsterImages.monsterId,
        drawn: sql<boolean>`${monsterImages.iconData} is not null`,
        cutOff: isCutOff(monsterImages.iconStartedAt),
      })
      .from(monsterImages)
      .innerJoin(monsters, eq(monsters.id, monsterImages.monsterId))
      .where(isNotNull(monsterImages.iconStartedAt))
      .orderBy(...defaultFirst),
  ]);
  const ofKind = (kind: Kind) =>
    creations
      .filter((creation) => creation.kind === kind)
      .map(({ id, name }) => {
        const own = icons.filter(({ monsterId }) => monsterId === id);
        return {
          id,
          name: name ?? "",
          // Until the default picture has an icon, another picture's will do.
          icon: own.find(({ drawn }) => drawn)?.id,
          drawingIcon: own.some(({ drawn, cutOff }) => !drawn && !cutOff),
        };
      });
  return { monster: ofKind("monster"), weapon: ofKind("weapon") };
}

export async function getCreation(id: string) {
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
            and ${isCutOff(monsterImages.startedAt)}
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
      ...withStats(monster),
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
  Awaited<ReturnType<typeof getCreation>>
>["images"][number];

export async function getImageFile(id: string) {
  const [image] = await db
    .select({ data: monsterImages.data, mediaType: monsterImages.mediaType })
    .from(monsterImages)
    .where(and(eq(monsterImages.id, id), eq(monsterImages.status, "ready")));
  if (!image?.data || !image.mediaType) return undefined;
  return { data: image.data, mediaType: image.mediaType };
}

/** The icon drawn from a picture. */
export async function getIconFile(imageId: string) {
  const [icon] = await db
    .select({ data: monsterImages.iconData, mediaType: monsterImages.iconMediaType })
    .from(monsterImages)
    .where(eq(monsterImages.id, imageId));
  if (!icon?.data || !icon.mediaType) return undefined;
  return { data: icon.data, mediaType: icon.mediaType };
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
