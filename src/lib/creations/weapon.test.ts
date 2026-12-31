import { describe, expect, it } from "vitest";
import { tidyWeapon, type WeaponStats } from "./weapon";

const weapon: WeaponStats = {
  rarity: "Rare",
  category: "Martial melee",
  type: "longsword",
  damage: "1d8",
  damageType: "slashing",
  properties: "Versatile (1d10)",
  weight: "3 lb.",
  value: "15 gp",
  bonus: 1,
  attunement: "Requires attunement by a wizard",
  charges: "3 charges",
  powers: [],
  curse: "No one can let go of it",
};

describe("tidyWeapon", () => {
  it("empties fields that only say there is nothing", () => {
    const tidied = tidyWeapon({
      ...weapon,
      damage: "1d8 slashing",
      attunement: "Yes",
      charges: "none",
      curse: "N/A",
    });
    expect(tidied).toEqual({
      ...weapon,
      attunement: "Requires attunement",
      charges: "",
      curse: "",
    });
  });

  it("doesn't count the magic bonus twice", () => {
    const damage = (text: string) => tidyWeapon({ ...weapon, bonus: 2, damage: text }).damage;
    expect(damage("1d4+2")).toBe("1d4");
    expect(damage("1d4 + 2 piercing")).toBe("1d4");
    expect(damage("1d4 + 3")).toBe("1d4 + 3");
  });

  it("leaves good stats alone", () => {
    expect(tidyWeapon(weapon)).toEqual(weapon);
    expect(tidyWeapon({ ...weapon, damage: "1d8 + 1d6 fire" }).damage).toBe("1d8 + 1d6 fire");
  });
});
