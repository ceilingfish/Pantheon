import { z } from "zod";
import { orEmpty } from "./text";

export const MAX_SPELL_LEVEL = 9;

export const SCHOOLS = [
  "Abjuration",
  "Conjuration",
  "Divination",
  "Enchantment",
  "Evocation",
  "Illusion",
  "Necromancy",
  "Transmutation",
] as const;

/** A fifth edition Dungeons & Dragons spell. */
export const spellStatsSchema = z.object({
  level: z.int().describe("0 for a cantrip, otherwise 1 to 9"),
  school: z.enum(SCHOOLS),
  castingTime: z.string().describe("e.g. 1 action"),
  ritual: z.boolean(),
  range: z.string().describe("e.g. 60 feet, or Self (15-foot cone)"),
  verbal: z.boolean(),
  somatic: z.boolean(),
  material: z.string().describe("e.g. a pinch of soot; empty if none"),
  concentration: z.boolean(),
  duration: z
    .string()
    .describe("Without the word concentration, e.g. Instantaneous, or 1 minute"),
  classes: z.string().describe("Who can learn it, e.g. Sorcerer, wizard"),
  description: z.string().describe("Complete 5e rules text"),
  higherLevels: z
    .string()
    .describe("What a higher spell slot does, or how a cantrip grows; empty if nothing"),
});

export type SpellStats = z.infer<typeof spellStatsSchema>;

/** Tidies up the ways the AI tends to misread a field. */
export function tidySpell(stats: SpellStats): SpellStats {
  const level = Math.min(MAX_SPELL_LEVEL, Math.max(0, stats.level));
  const duration = stats.duration.trim().replace(/^concentration,?\s*/i, "");
  return {
    ...stats,
    level,
    // Rituals are cast without a spell slot, which cantrips never need.
    ritual: stats.ritual && level > 0,
    material: orEmpty(stats.material),
    concentration: stats.concentration || duration !== stats.duration.trim(),
    duration: duration.replace(/^./, (first) => first.toUpperCase()),
    higherLevels: orEmpty(stats.higherLevels),
  };
}

export const levelName = (level: number) =>
  level === 0 ? "Cantrip" : `${level}${["st", "nd", "rd"][level - 1] ?? "th"} level`;

/** The line under a spell's name, e.g. "3rd-level evocation (ritual)". */
export function describeSpell({ level, school, ritual }: SpellStats) {
  if (level === 0) return `${school} cantrip`;
  const type = `${levelName(level).replace(" ", "-")} ${school.toLowerCase()}`;
  return ritual ? `${type} (ritual)` : type;
}
