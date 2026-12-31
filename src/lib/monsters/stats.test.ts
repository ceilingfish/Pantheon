import { describe, expect, it } from "vitest";
import { abilityModifier, challengeDetails } from "./stats";

describe("abilityModifier", () => {
  it.each([
    [1, "−5"],
    [9, "−1"],
    [10, "+0"],
    [11, "+0"],
    [18, "+4"],
    [30, "+10"],
  ])("gives %i a modifier of %s", (score, modifier) => {
    expect(abilityModifier(score)).toBe(modifier);
  });
});

describe("challengeDetails", () => {
  it.each([
    ["1/8", "25", "+2"],
    ["1", "200", "+2"],
    ["4", "1,100", "+2"],
    ["5", "1,800", "+3"],
    ["17", "18,000", "+6"],
    ["30", "155,000", "+9"],
  ])("looks up challenge %s", (rating, xp, proficiencyBonus) => {
    expect(challengeDetails(rating)).toEqual({ xp, proficiencyBonus });
  });
});
