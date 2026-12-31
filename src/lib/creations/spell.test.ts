import { describe, expect, it } from "vitest";
import { describeSpell, type SpellStats, tidySpell } from "./spell";

const spell: SpellStats = {
  level: 3,
  school: "Evocation",
  castingTime: "1 action",
  ritual: false,
  range: "60 feet",
  verbal: true,
  somatic: true,
  material: "a pinch of soot",
  concentration: false,
  duration: "Instantaneous",
  classes: "Wizard",
  description: "It burns.",
  higherLevels: "It burns more.",
};

describe("tidySpell", () => {
  it("leaves good stats alone", () => {
    expect(tidySpell(spell)).toEqual(spell);
  });

  it("moves concentration out of the duration", () => {
    expect(tidySpell({ ...spell, duration: "Concentration, up to 1 minute" })).toMatchObject({
      concentration: true,
      duration: "Up to 1 minute",
    });
  });

  it("keeps levels possible, and never makes a cantrip a ritual", () => {
    expect(tidySpell({ ...spell, level: 12 }).level).toBe(9);
    expect(tidySpell({ ...spell, level: -1, ritual: true, material: "None" })).toMatchObject({
      level: 0,
      ritual: false,
      material: "",
    });
  });
});

describe("describeSpell", () => {
  it("words each level the way the rules do", () => {
    const describe = (level: number, ritual = false) =>
      describeSpell({ ...spell, level, ritual });
    expect(describe(0)).toBe("Evocation cantrip");
    expect(describe(1, true)).toBe("1st-level evocation (ritual)");
    expect([2, 3, 4].map((level) => describe(level))).toEqual([
      "2nd-level evocation",
      "3rd-level evocation",
      "4th-level evocation",
    ]);
  });
});
