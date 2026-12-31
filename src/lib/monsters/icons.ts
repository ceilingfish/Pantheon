import "server-only";
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { generateImage } from "@/lib/ai/openrouter";
import type { DungeonPlan } from "@/lib/creations/dungeon";
import type { Kind } from "@/lib/creations/kinds";
import { db } from "@/lib/db";
import { monsterImages, monsters } from "@/lib/db/schema";
import { defaultFirst, getImageFile, isCutOff } from "./queries";

/** What gets an icon. Dungeons don't, because nothing shows them small. */
export const ICON_KINDS = ["monster", "weapon", "spell"] as const satisfies Kind[];
type IconKind = (typeof ICON_KINDS)[number];

const SUBJECTS: Record<IconKind, { subject: string; show: string }> = {
  monster: {
    subject: "creature",
    show: "Show only its head, or its most distinctive part if it has no head, facing the viewer or turned slightly.",
  },
  weapon: {
    subject: "weapon",
    show: "Show only the weapon, at a diagonal, with nothing around it. If it is long and thin, show just its most distinctive end, large.",
  },
  spell: {
    subject: "magic spell",
    show: "Show only the magic itself, as one simple emblem of what the spell does, without the caster or the setting.",
  },
};

const iconPrompt = (kind: IconKind) => {
  const { subject, show } = SUBJECTS[kind];
  return `Make a round token of the ${subject} in the attached picture, for a Dungeons & Dragons battle map. It is shown as a tiny circle about 30 pixels wide, so it has to be recognisable at a glance.

- ${show} Fill the picture, with the important parts well inside the largest circle that fits.
- Keep the ${subject}'s own shapes, colours, markings and other features, so that it is clearly the same one.
- Simplify it: a few big, bold shapes, strong contrast between light and dark, a crisp dark outline and no fine detail.
- Put it on a plain, flat background in one pale or dark colour that stands out from the ${subject}.
- No text, letters, border, frame, ring or watermark.`;
};

/**
 * Finds the creations whose default picture has no icon, and marks those icons as
 * being drawn. Give it a creation, or a dungeon for everything placed in it.
 * Returns what to pass to drawIcons. Failures are logged, never thrown, because
 * whatever was being saved matters more.
 */
export async function claimIcons(creationId: string): Promise<string[]> {
  try {
    const [creation] = await db
      .select({ kind: monsters.kind, stats: monsters.stats })
      .from(monsters)
      .where(eq(monsters.id, creationId));
    const creationIds =
      creation?.kind === "dungeon"
        ? creationsIn(creation.stats as DungeonPlan | null)
        : [creationId];
    if (creationIds.length === 0) return [];

    const defaults = await db
      .selectDistinctOn([monsterImages.monsterId], {
        id: monsterImages.id,
        status: monsterImages.status,
      })
      .from(monsterImages)
      .innerJoin(monsters, eq(monsters.id, monsterImages.monsterId))
      .where(
        and(
          inArray(monsterImages.monsterId, creationIds),
          inArray(monsters.kind, ICON_KINDS),
          // One still being painted counts, as it's about to become the default.
          or(
            eq(monsterImages.status, "ready"),
            and(
              eq(monsterImages.status, "pending"),
              sql`not ${isCutOff(monsterImages.startedAt)}`,
            ),
          ),
        ),
      )
      .orderBy(monsterImages.monsterId, ...defaultFirst);
    const ready = defaults.filter(({ status }) => status === "ready").map(({ id }) => id);
    if (ready.length === 0) return [];

    // Checked and marked in one go, so that nothing is drawn twice.
    const claimed = await db
      .update(monsterImages)
      .set({ iconStartedAt: new Date() })
      .where(
        and(
          inArray(monsterImages.id, ready),
          isNull(monsterImages.iconData),
          or(
            isNull(monsterImages.iconStartedAt),
            isCutOff(monsterImages.iconStartedAt),
          ),
        ),
      )
      .returning({ id: monsterImages.id });
    return claimed.map(({ id }) => id);
  } catch (error) {
    console.error(`Couldn't look for icons to draw for ${creationId}:`, error);
    return [];
  }
}

const creationsIn = (plan: DungeonPlan | null) => [
  ...new Set(
    plan?.rooms.flatMap(({ features }) =>
      features.flatMap(({ creationId }) => creationId ?? []),
    ),
  ),
];

/**
 * Draws icons that were claimed, and returns how many worked. Failures are logged,
 * and can be claimed again.
 */
export async function drawIcons(imageIds: string[]): Promise<number> {
  const drawn = await Promise.all(
    imageIds.map(async (id) => {
      const thisOne = eq(monsterImages.id, id);
      try {
        const [creation] = await db
          .select({ kind: monsters.kind })
          .from(monsterImages)
          .innerJoin(monsters, eq(monsters.id, monsterImages.monsterId))
          .where(thisOne);
        const picture = await getImageFile(id);
        // It may have been deleted since it was claimed.
        if (!picture || !creation || creation.kind === "dungeon") return false;
        const icon = await generateImage(iconPrompt(creation.kind), [picture], "medium");
        await db
          .update(monsterImages)
          .set({ iconData: icon.data, iconMediaType: icon.mediaType })
          .where(thisOne);
        return true;
      } catch (error) {
        console.error(`Couldn't draw an icon from picture ${id}:`, error);
        await db.update(monsterImages).set({ iconStartedAt: null }).where(thisOne);
        return false;
      }
    }),
  );
  return drawn.filter(Boolean).length;
}
