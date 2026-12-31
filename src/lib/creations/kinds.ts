import { z } from "zod";
import type { MonsterStats } from "@/lib/monsters/stats";
import { describeLevels, type DungeonPlan } from "./dungeon";
import { describeSpell, type SpellStats } from "./spell";
import { type WeaponStats, weaponDamage } from "./weapon";

export const KINDS = ["monster", "weapon", "spell", "dungeon"] as const;
export const kindSchema = z.enum(KINDS);
export type Kind = z.infer<typeof kindSchema>;

/** The main part of each kind of creation, besides its name and story. */
export interface StatsByKind {
  monster: MonsterStats;
  weapon: WeaponStats;
  spell: SpellStats;
  dungeon: DungeonPlan;
}
export type Stats = StatsByKind[Kind];

/** Ties the stats to their kind, so checking the kind narrows the stats. */
export type KindWithStats = {
  [K in Kind]: { kind: K; stats: StatsByKind[K] | null };
}[Kind];

export const KIND_TEXT: Record<
  Kind,
  {
    plural: string;
    story: string;
    storyWaiting: string;
    stats: string;
    statsWaiting: string;
    placeholder: string;
    pictureOnly: string;
  }
> = {
  monster: {
    plural: "Monsters",
    story: "Biography",
    storyWaiting: "Your monster's story will appear here.",
    stats: "Stats",
    statsWaiting: "Its Dungeons & Dragons stats will appear here.",
    placeholder:
      "What does your monster look like? Type, press the microphone, or drop in a picture for it to look like.",
    pictureOnly: "Make my monster look like this!",
  },
  weapon: {
    plural: "Weapons",
    story: "History",
    storyWaiting: "Your weapon's story will appear here.",
    stats: "Stats",
    statsWaiting: "Its Dungeons & Dragons stats will appear here.",
    placeholder:
      "What kind of weapon is it? Is it magical? Type, press the microphone, or drop in a picture for it to look like.",
    pictureOnly: "Make my weapon look like this!",
  },
  spell: {
    plural: "Spells",
    story: "Origins",
    storyWaiting: "Your spell's story will appear here.",
    stats: "Spell",
    statsWaiting: "Its Dungeons & Dragons rules will appear here.",
    placeholder:
      "What does your spell do? Type, press the microphone, or drop in a picture for it to look like.",
    pictureOnly: "Make my spell look like this!",
  },
  dungeon: {
    plural: "Dungeons",
    story: "Story",
    storyWaiting: "Your dungeon's story will appear here.",
    stats: "Map",
    statsWaiting: "A map of its rooms will appear here.",
    placeholder:
      "Where is your dungeon, and what's inside? Type, press the microphone, or drop in a picture for it to look like.",
    pictureOnly: "Make my dungeon look like this!",
  },
};

export const createPath = (kind: Kind) =>
  kind === "monster" ? ("/create" as const) : (`/create/${kind}` as const);

export const creationHref = (kind: Kind, id: string) =>
  `${createPath(kind)}?${kind}=${id}`;

/** One line that sums a creation up in a list. */
export function summarise({ kind, stats }: KindWithStats) {
  if (!stats) return undefined;
  switch (kind) {
    case "monster":
      return `${stats.size} ${stats.type} · Challenge ${stats.challengeRating}`;
    case "weapon":
      return `${stats.rarity} ${stats.type} · ${weaponDamage(stats)} ${stats.damageType}`;
    case "spell":
      return `${describeSpell(stats)} · ${stats.range}`;
    case "dungeon":
      return `${stats.rooms.length} ${stats.rooms.length === 1 ? "room" : "rooms"} · ${describeLevels(stats)}`;
  }
}
