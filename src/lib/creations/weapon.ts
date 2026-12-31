import { z } from "zod";
import { orEmpty } from "./text";

export const WEAPON_CATEGORIES = [
  "Simple melee",
  "Simple ranged",
  "Martial melee",
  "Martial ranged",
] as const;

/** "Ordinary" weapons aren't magical; the rest are the usual rarities. */
export const RARITIES = [
  "Ordinary",
  "Common",
  "Uncommon",
  "Rare",
  "Very rare",
  "Legendary",
  "Artifact",
] as const;

/** A fifth edition Dungeons & Dragons weapon, magical or not. */
export const weaponStatsSchema = z.object({
  rarity: z.enum(RARITIES).describe("Ordinary if it isn't magical"),
  category: z.enum(WEAPON_CATEGORIES),
  type: z.string().describe("The weapon in the rules it is based on, in lower case, e.g. longsword or warhammer"),
  damage: z.string().describe("Only the dice, e.g. 1d8. No bonus and no damage type"),
  damageType: z.string().describe("One word for what the dice do, e.g. slashing"),
  properties: z
    .string()
    .describe("e.g. Finesse, light, thrown (range 20/60 ft.); empty if none"),
  weight: z.string().describe("e.g. 3 lb."),
  value: z.string().describe("In gold pieces, e.g. 15 gp, or priceless"),
  bonus: z
    .int()
    .min(0)
    .describe(
      "Added to attack and damage rolls. 0 if ordinary, otherwise 0 to 3; higher only if the child asks",
    ),
  attunement: z
    .string()
    .describe("e.g. Requires attunement by a wizard; empty if it doesn't"),
  charges: z
    .string()
    .describe("Only how many and how they come back, e.g. 7 charges, regains 1d6 + 1 at dawn. Empty if none. What they do goes in powers"),
  powers: z
    .array(
      z.object({
        name: z.string(),
        description: z
          .string()
          .describe("Full 5e rules text, with action used, range, dice and save DCs"),
      }),
    )
    .describe("Magical powers. Always empty for ordinary weapons"),
  curse: z.string().describe("Rules text; empty unless it is cursed"),
});

export type WeaponStats = z.infer<typeof weaponStatsSchema>;

/** Tidies up the ways the AI tends to misread a field. */
export function tidyWeapon(stats: WeaponStats): WeaponStats {
  return {
    ...stats,
    damage: stats.damage
      .trim()
      // "1d8 slashing" repeats the damage type, but "1d8 + 1d6 fire" says more.
      .replace(/^(\d+(?:d\d+)?(?: ?\+ ?\d+)?) [a-z]+$/i, "$1")
      // The bonus is added when the damage is shown, so it mustn't be here too.
      .replace(/ ?\+ ?(\d+)$/, (match, added) =>
        Number(added) === stats.bonus ? "" : match,
      ),
    properties: orEmpty(stats.properties),
    attunement: /^(yes|required)\.?$/i.test(stats.attunement.trim())
      ? "Requires attunement"
      : orEmpty(stats.attunement),
    charges: orEmpty(stats.charges),
    curse: orEmpty(stats.curse),
  };
}

/** What to roll for damage, with any magical bonus. */
export const weaponDamage = ({ damage, bonus }: WeaponStats) =>
  bonus > 0 ? `${damage} + ${bonus}` : damage;
