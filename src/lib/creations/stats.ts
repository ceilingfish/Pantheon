import { monsterStatsSchema } from "@/lib/monsters/stats";
import { dungeonPlanSchema, storedPlanSchema, tidyDungeon } from "./dungeon";
import type { Kind, Stats } from "./kinds";
import { spellStatsSchema, tidySpell } from "./spell";
import { tidyWeapon, weaponStatsSchema } from "./weapon";

/** What the AI is asked for. */
export const STATS_SCHEMAS = {
  monster: monsterStatsSchema,
  weapon: weaponStatsSchema,
  spell: spellStatsSchema,
  dungeon: dungeonPlanSchema,
};

/** Checks stats against their kind, and fixes any that can't be used as they are. */
export function parseStats(kind: Kind, stats: unknown): Stats {
  switch (kind) {
    case "monster":
      return monsterStatsSchema.parse(stats);
    case "weapon":
      return tidyWeapon(weaponStatsSchema.parse(stats));
    case "spell":
      return tidySpell(spellStatsSchema.parse(stats));
    case "dungeon":
      return tidyDungeon(storedPlanSchema.parse(stats));
  }
}
