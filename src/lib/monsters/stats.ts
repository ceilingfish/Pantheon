import { z } from "zod";

export const SIZES = [
  "Tiny",
  "Small",
  "Medium",
  "Large",
  "Huge",
  "Gargantuan",
] as const;

export const CHALLENGE_RATINGS = [
  "0", "1/8", "1/4", "1/2",
  ...Array.from({ length: 30 }, (_, i) => String(i + 1)),
] as [string, ...string[]];

const XP = [
  0, 25, 50, 100, 200, 450, 700, 1100, 1800, 2300, 2900, 3900, 5000, 5900,
  7200, 8400, 10000, 11500, 13000, 15000, 18000, 20000, 22000, 25000, 33000,
  41000, 50000, 62000, 75000, 90000, 105000, 120000, 135000, 155000,
];

export const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"] as const;

export const ABILITY_NAMES = {
  str: "Strength",
  dex: "Dexterity",
  con: "Constitution",
  int: "Intelligence",
  wis: "Wisdom",
  cha: "Charisma",
};

// There are no upper limits, because a child may well ask for a million hit
// points. Limits aren't sent to the AI, so descriptions spell them out.
const ability = z
  .int()
  .min(1)
  .describe("10 is average. 1 to 30, or higher only if the child asks");

const features = (description: string) =>
  z
    .array(
      z.object({
        name: z.string(),
        description: z
          .string()
          .describe("Full 5e rules text, with attack bonus, reach, damage dice and save DCs"),
      }),
    )
    .describe(description);

/** A fifth edition Dungeons & Dragons stat block. */
export const monsterStatsSchema = z.object({
  size: z.enum(SIZES),
  type: z.string().describe("Creature type, e.g. dragon or monstrosity"),
  alignment: z.string(),
  challengeRating: z.enum(CHALLENGE_RATINGS),
  armorClass: z
    .int()
    .min(1)
    .describe("Usually 10 to 25; higher only if the child asks"),
  armorType: z.string().describe("e.g. natural armor; empty if none"),
  hitPoints: z.int().min(1).describe("The average of hitDice"),
  hitDice: z.string().describe("e.g. 7d10 + 14"),
  speed: z.string().describe("e.g. 25 ft., fly 30 ft."),
  abilities: z.object({
    str: ability,
    dex: ability,
    con: ability,
    int: ability,
    wis: ability,
    cha: ability,
  }),
  savingThrows: z.string().describe("e.g. Dex +5, Con +7; empty if none"),
  skills: z.string().describe("e.g. Stealth +5; empty if none"),
  damageVulnerabilities: z.string().describe("Empty if none"),
  damageResistances: z.string().describe("Empty if none"),
  damageImmunities: z.string().describe("Empty if none"),
  conditionImmunities: z.string().describe("Empty if none"),
  senses: z.string().describe("Including passive Perception"),
  languages: z.string().describe("Empty if none"),
  traits: features("Passive special abilities"),
  actions: features("At least one attack"),
  bonusActions: features("Often empty"),
  reactions: features("Often empty"),
  legendaryActions: features("Only for boss monsters, otherwise empty"),
});

export type MonsterStats = z.infer<typeof monsterStatsSchema>;

const signed = (value: number) => (value < 0 ? `−${-value}` : `+${value}`);

export const abilityModifier = (score: number) =>
  signed(Math.floor((score - 10) / 2));

export function challengeDetails(rating: string) {
  const index = CHALLENGE_RATINGS.indexOf(rating);
  // The four ratings below 1 share the lowest bonus.
  const level = Math.max(1, index - 3);
  return {
    xp: XP[index].toLocaleString("en"),
    proficiencyBonus: signed(Math.ceil(level / 4) + 1),
  };
}
