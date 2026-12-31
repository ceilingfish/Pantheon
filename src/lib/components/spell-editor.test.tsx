import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SpellStats } from "@/lib/creations/spell";
import { SpellBlock } from "./spell-block";
import { SpellEditor } from "./spell-editor";

const stats: SpellStats = {
  level: 0,
  school: "Illusion",
  castingTime: "1 action",
  ritual: false,
  range: "30 feet",
  verbal: false,
  somatic: true,
  material: "",
  concentration: true,
  duration: "Up to 1 minute",
  classes: "Bard",
  description: "A shadow dances.",
  higherLevels: "",
};

const onSave = vi.fn<(stats: SpellStats) => Promise<void>>();
const save = () =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save spell" }));
  });

describe("SpellEditor", () => {
  beforeEach(() => {
    onSave.mockReset().mockResolvedValue();
    render(<SpellEditor stats={stats} onSave={onSave} onCancel={() => {}} />);
  });

  it("saves everything unchanged when nothing was edited", async () => {
    await save();
    expect(onSave).toHaveBeenCalledExactlyOnceWith(stats);
  });

  it("saves edited levels and ticks", async () => {
    fireEvent.change(screen.getByLabelText("Level"), { target: { value: "4" } });
    fireEvent.click(screen.getByLabelText("Ritual"));
    fireEvent.click(screen.getByLabelText("Concentration"));
    await save();
    expect(onSave).toHaveBeenCalledExactlyOnceWith({
      ...stats,
      level: 4,
      ritual: true,
      concentration: false,
    });
  });
});

describe("SpellBlock", () => {
  it("words the spell the way a rulebook does", () => {
    render(<SpellBlock stats={stats} />);
    expect(screen.getByText("Illusion cantrip")).toBeInTheDocument();
    expect(screen.getByText("Concentration, up to 1 minute")).toBeInTheDocument();
  });
});
