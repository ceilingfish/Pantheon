import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MonsterStats } from "@/lib/monsters/stats";
import { StatEditor } from "./stat-editor";

const stats: MonsterStats = {
  size: "Large",
  type: "ooze",
  alignment: "neutral",
  challengeRating: "1/2",
  armorClass: 13,
  armorType: "",
  hitPoints: 45,
  hitDice: "6d10 + 12",
  speed: "30 ft.",
  abilities: { str: 16, dex: 8, con: 14, int: 3, wis: 10, cha: 5 },
  savingThrows: "",
  skills: "Stealth +4",
  damageVulnerabilities: "",
  damageResistances: "",
  damageImmunities: "acid",
  conditionImmunities: "",
  senses: "passive Perception 10",
  languages: "",
  traits: [{ name: "Amorphous", description: "Squeezes through gaps." }],
  actions: [
    { name: "Slam", description: "Hits hard." },
    { name: "Spit", description: "Spits acid." },
  ],
  bonusActions: [],
  reactions: [],
  legendaryActions: [],
};

const onSave = vi.fn<(stats: MonsterStats) => Promise<void>>();
const click = (name: string, index = 0) =>
  fireEvent.click(screen.getAllByRole("button", { name, hidden: true })[index]);
const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const save = async () => {
  click("Save stats");
  await act(async () => {});
};

describe("StatEditor", () => {
  beforeEach(() => {
    onSave.mockReset().mockResolvedValue();
    render(<StatEditor stats={stats} onSave={onSave} onCancel={() => {}} />);
  });

  it("saves everything unchanged when nothing was edited", async () => {
    await save();
    expect(onSave).toHaveBeenCalledExactlyOnceWith(stats);
  });

  it("saves edited values and added and removed actions", async () => {
    fill("Hit points", "1000000");
    fill("Speed", "10 ft.");
    fill("Challenge", "7");
    click("Remove", 0);
    click("Add to actions");
    fireEvent.change(screen.getAllByLabelText("Name")[1], {
      target: { value: "Burp" },
    });
    fireEvent.change(screen.getAllByLabelText("What it does")[1], {
      target: { value: "It smells." },
    });
    await save();
    expect(onSave).toHaveBeenCalledExactlyOnceWith({
      ...stats,
      hitPoints: 1000000,
      speed: "10 ft.",
      challengeRating: "7",
      actions: [stats.actions[1], { name: "Burp", description: "It smells." }],
    });
  });

  it("keeps the edits when saving fails", async () => {
    onSave.mockRejectedValueOnce(new Error("offline"));
    fill("Speed", "5 ft.");
    await save();
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't save");
    expect(screen.getByLabelText("Speed")).toHaveValue("5 ft.");
  });
});
