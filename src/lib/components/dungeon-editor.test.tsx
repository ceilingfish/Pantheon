import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type DungeonPlan, newFeature, type Pantheon } from "@/lib/creations/dungeon";
import { DungeonEditor } from "./dungeon-editor";
import { DungeonPlanView } from "./dungeon-plan";

const room = (name: string): DungeonPlan["rooms"][number] => ({
  name,
  description: `About the ${name}`,
  width: 5,
  height: 4,
  features: [{ ...newFeature("trap", { x: 2, y: 1 }), name: "Darts", damage: "2d6 piercing" }],
});
const plan: DungeonPlan = {
  minLevel: 1,
  maxLevel: 4,
  rooms: [room("Gate"), room("Hall"), room("Crypt")],
  connections: [
    { from: 1, to: 2, direction: "east", kind: "door" },
    { from: 2, to: 3, direction: "south", kind: "secret" },
  ],
};

const pantheon: Pantheon = {
  monster: [
    { id: "815cfce3-e78d-4051-8268-fb57b4b9467a", name: "Nip", icon: "nips-picture" },
  ],
  weapon: [{ id: "92c384ce-6b09-4e0a-8584-2f35a1f79ac1", name: "Emberbrand" }],
};

const onSave = vi.fn<(plan: DungeonPlan) => Promise<void>>();
const onPickCreation = vi.fn();
const icons = (container: ParentNode) =>
  [...container.querySelectorAll("image")].map((image) => image.getAttribute("href"));
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const save = () => act(async () => click("Save map"));

describe("DungeonEditor", () => {
  beforeEach(() => {
    onSave.mockReset().mockResolvedValue();
    render(
      <DungeonEditor
        plan={plan}
        pantheon={pantheon}
        onPickCreation={onPickCreation}
        onSave={onSave}
        onCancel={() => {}}
      />,
    );
  });

  it("saves everything unchanged when nothing was edited", async () => {
    await save();
    expect(onSave).toHaveBeenCalledExactlyOnceWith(plan);
  });

  it("renumbers corridors when a room is removed", async () => {
    click("Remove room 1");
    await save();
    expect(onSave).toHaveBeenCalledExactlyOnceWith({
      ...plan,
      rooms: [plan.rooms[1], plan.rooms[2]],
      connections: [{ from: 1, to: 2, direction: "south", kind: "secret" }],
    });
  });

  it("adds a room joined to the last one, and shows it on the map", async () => {
    click("Add a room");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Vault" } });
    expect(screen.getByRole("group", { name: /Map of 4 rooms/ })).toBeInTheDocument();
    await save();
    const saved = onSave.mock.calls[0][0];
    expect(saved.rooms[3].name).toBe("Vault");
    expect(saved.connections[2]).toMatchObject({ from: 1, to: 4 });
  });

  it("adds a monster from the pantheon, and treasure with gold", async () => {
    click("Add monster");
    expect(icons(document)).toEqual([]);
    fireEvent.change(screen.getByLabelText("Which monster"), {
      target: { value: pantheon.monster[0].id },
    });
    // On the map, and beside its details.
    expect(icons(document)).toEqual([
      expect.stringContaining("nips-picture"),
      expect.stringContaining("nips-picture"),
    ]);
    expect(onPickCreation).toHaveBeenCalledExactlyOnceWith(pantheon.monster[0].id);
    const howMany = screen.getByLabelText("How many");
    fireEvent.change(howMany, { target: { value: "" } });
    expect(howMany).toHaveValue(null);
    fireEvent.change(howMany, { target: { value: "10" } });
    expect(screen.getByRole("button", { name: /^Monster: 10 × Nip, in room 1/ })).toBeInTheDocument();
    click("Add treasure");
    fireEvent.change(screen.getByLabelText("Gold pieces"), { target: { value: "250" } });
    await save();
    const [trap, monster, treasure] = onSave.mock.calls[0][0].rooms[0].features;
    expect(trap).toEqual(plan.rooms[0].features[0]);
    expect(monster).toMatchObject({ name: "Nip", count: 10, creationId: pantheon.monster[0].id });
    expect(treasure).toMatchObject({ type: "treasure", gold: 250 });
  });

  it("adds a portal and where it leads", async () => {
    click("Add portal");
    fireEvent.change(screen.getByLabelText("Where it leads"), {
      target: { value: "The Feywild" },
    });
    await save();
    expect(onSave.mock.calls[0][0].rooms[0].features[1]).toMatchObject({
      type: "portal",
      description: "The Feywild",
    });
  });

  it("adds rubble, and turns it into tougher vines", async () => {
    click("Add obstacle");
    const onMap = (name: RegExp) => screen.getByRole("button", { name });
    // It covers exactly one square, however much room there is.
    const icon = onMap(/^Obstacle: Rubble \(20 hit points\), in room 1/).querySelector("svg");
    expect(icon).toHaveAttribute("width", "1");
    fireEvent.change(screen.getByLabelText("Icon"), { target: { value: "vines" } });
    const hitPoints = screen.getByLabelText("Hit points");
    fireEvent.change(hitPoints, { target: { value: "" } });
    expect(hitPoints).toHaveValue(null);
    fireEvent.change(hitPoints, { target: { value: "35" } });
    expect(onMap(/^Obstacle: Vines \(35 hit points\), in room 1/)).toBeInTheDocument();
    await save();
    expect(onSave.mock.calls[0][0].rooms[0].features[1]).toMatchObject({
      type: "obstacle",
      look: "vines",
      hitPoints: 35,
    });
  });

  it("moves things with the arrow keys, but not through walls", async () => {
    const trap = () => screen.getByRole("button", { name: /^Trap: Darts, in room 1/ });
    fireEvent.keyDown(trap(), { key: "ArrowRight" });
    for (let press = 0; press < 4; press++) fireEvent.keyDown(trap(), { key: "ArrowUp" });
    await save();
    expect(onSave.mock.calls[0][0].rooms[0].features[0]).toMatchObject({ x: 3, y: 0 });
  });

  it("adds a secret tunnel with a door that can be moved", async () => {
    click("Add a secret tunnel");
    const door = screen.getByRole("button", { name: /^Secret door of room 1, to room 2/ });
    fireEvent.keyDown(door, { key: "ArrowRight" });
    fireEvent.keyDown(door, { key: "ArrowDown" });
    await save();
    expect(onSave.mock.calls[0][0].connections[2]).toMatchObject({
      from: 1,
      to: 2,
      kind: "secret",
      fromDoor: { offset: expect.any(Number) },
    });
  });
});

describe("DungeonPlanView", () => {
  it("shows a monster's own icon on the map and in the notes", () => {
    const [{ id, name }] = pantheon.monster;
    const monster = { ...newFeature("monster", { x: 1, y: 1 }), name, creationId: id };
    const stranger = { ...newFeature("monster", { x: 3, y: 3 }), name: "Goblin" };
    const { container } = render(
      <DungeonPlanView
        plan={{ ...plan, rooms: [{ ...plan.rooms[0], features: [monster, stranger] }], connections: [] }}
        pantheon={pantheon}
      />,
    );
    expect(icons(container.querySelector("figure")!)).toHaveLength(1);
    expect(icons(container.querySelector("ol")!)).toHaveLength(1);
  });

  it("lists each room with where it leads", () => {
    render(<DungeonPlanView plan={plan} />);
    expect(screen.getByRole("heading", { name: "2. Hall" })).toBeInTheDocument();
    expect(
      screen.getByText("Leads to room 1 (door), room 3 (secret door)"),
    ).toBeInTheDocument();
  });

  it("links to creations under the name they have now", () => {
    const [{ id }] = pantheon.weapon;
    const treasure = {
      ...newFeature("treasure", { x: 1, y: 1 }),
      name: "Old name",
      gold: 1200,
      creationId: id,
    };
    render(
      <DungeonPlanView
        plan={{ ...plan, rooms: [{ ...plan.rooms[0], features: [treasure] }], connections: [] }}
        pantheon={pantheon}
      />,
    );
    expect(
      screen.getByRole("link", { name: "Emberbrand and 1,200 gold pieces" }),
    ).toHaveAttribute("href", `/create/weapon?weapon=${id}`);
  });
});
