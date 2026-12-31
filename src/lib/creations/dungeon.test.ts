import { describe, expect, it } from "vitest";
import {
  DIRECTIONS,
  DOOR_KINDS,
  type DungeonPlan,
  newFeature,
  restoreHandmade,
  ROOM_FEATURES,
  tidyDungeon,
} from "./dungeon";
import { findWalls, layOutDungeon, nearestDoor } from "./dungeon-layout";

const room = (width = 5, height = 4): DungeonPlan["rooms"][number] => ({
  name: "Room",
  description: "",
  width,
  height,
  features: [],
});
const link = (from: number, to: number): DungeonPlan["connections"][number] => ({
  from,
  to,
  direction: "east",
  kind: "door",
});

/** Repeatable, so that a failure can be looked into. */
function randomPlan(seed: number): DungeonPlan {
  let state = seed;
  const random = (limit: number) => {
    state = (state * 48271) % 2147483647;
    return state % limit;
  };
  const count = 1 + random(40);
  return {
    minLevel: 1, maxLevel: 4,
    rooms: Array.from({ length: count }, () => room(random(20), random(20))),
    connections: Array.from({ length: random(count * 2) }, () => ({
      from: random(count + 2),
      to: random(count + 2),
      direction: DIRECTIONS[random(4)],
      kind: DOOR_KINDS[random(4)],
    })),
  };
}

describe("tidyDungeon", () => {
  it("drops impossible and repeated connections and joins cut off rooms", () => {
    const { connections } = tidyDungeon({
      minLevel: 1, maxLevel: 4,
      rooms: [room(), room(), room(), room()],
      connections: [link(1, 1), link(1, 9), link(0, 2), link(1, 2), link(2, 1), link(3, 4)],
    });
    expect(connections.map(({ from, to }) => [from, to])).toEqual([[1, 2], [3, 4], [2, 3]]);
  });

  it("keeps rooms to a size that can be drawn, and leaves tidy plans alone", () => {
    const tidied = tidyDungeon({ minLevel: 1, maxLevel: 4, rooms: [room(1, 99)], connections: [] });
    expect(tidied.rooms[0]).toMatchObject({ width: 3, height: 12 });
    expect(tidyDungeon(tidied)).toEqual(tidied);
  });

  it("places features stored in the old form, and keeps all of them apart", () => {
    const old = ROOM_FEATURES.slice(0, 8) as unknown as DungeonPlan["rooms"][number]["features"];
    const piled = [1, 2, 3].map(() => newFeature("trap", { x: 99, y: -5 }));
    const { rooms } = tidyDungeon({
      minLevel: 1, maxLevel: 4,
      rooms: [{ ...room(3, 3), features: old }, { ...room(5, 4), features: piled }],
      connections: [],
    });
    expect(rooms[0].features.map(({ type }) => type)).toEqual(ROOM_FEATURES.slice(0, 8));
    expect(rooms[1].features[0]).toMatchObject({ x: 4, y: 0 });
    for (const { width, height, features } of rooms) {
      expect(new Set(features.map(({ x, y }) => `${x},${y}`)).size).toBe(features.length);
      expect(features.every(({ x, y }) => x >= 0 && y >= 0 && x < width && y < height)).toBe(true);
    }
  });

  it("makes sure obstacles can be destroyed, and fills in features stored before them", () => {
    const { hitPoints, look, ...older } = newFeature("trap", { x: 1, y: 1 });
    const weak = { ...newFeature("obstacle", { x: 2, y: 2 }), hitPoints: -3 };
    const { rooms } = tidyDungeon({
      minLevel: 1, maxLevel: 4,
      rooms: [{ ...room(), features: [older as typeof weak, weak] }],
      connections: [],
    });
    expect(rooms[0].features[0]).toEqual({ ...older, hitPoints, look });
    expect(rooms[0].features[1].hitPoints).toBe(1);
  });

  it("allows a secret tunnel beside an ordinary door", () => {
    const connections = [link(1, 2), { ...link(2, 1), kind: "secret" as const }];
    const plan = { minLevel: 1, maxLevel: 4, rooms: [room(), room()], connections };
    expect(tidyDungeon(plan).connections).toEqual(connections);
  });

  it.each([
    ["1. Entry Hall", "Entry Hall"],
    ["Room 12: Armoury", "Armoury"],
    ["2) Vault", "Vault"],
    ["3 Kings Hall", "3 Kings Hall"],
    ["Room 4", "Room 4"],
  ])("takes the number off the name %s", (name, expected) => {
    const { rooms } = tidyDungeon({
      minLevel: 1, maxLevel: 4,
      rooms: [{ ...room(), name }],
      connections: [],
    });
    expect(rooms[0].name).toBe(expected);
  });
});

describe("restoreHandmade", () => {
  it("links creations by name and keeps doors that were moved", () => {
    const door = { side: "north", offset: 2 } as const;
    const monster = (name: string, creationId?: string) => ({
      ...newFeature("monster", { x: 1, y: 1 }),
      name,
      ...(creationId && { creationId }),
    });
    const plan = (features: DungeonPlan["rooms"][number]["features"]): DungeonPlan => ({
      minLevel: 1, maxLevel: 4,
      rooms: [{ ...room(), features }, room()],
      connections: [link(1, 2)],
    });
    const previous = plan([monster("Old Name", "renamed")]);
    previous.connections[0].fromDoor = door;
    const { rooms, connections } = restoreHandmade(
      plan([monster("nip "), monster("Old name"), monster("Goblin")]),
      previous,
      { monster: [{ id: "nip", name: "Nip" }], weapon: [{ id: "w", name: "Goblin" }] },
    );
    expect(rooms[0].features.map(({ creationId }) => creationId)).toEqual(["nip", "renamed", null]);
    expect(connections[0].fromDoor).toEqual(door);
  });
});

describe("layOutDungeon", () => {
  it("puts doors where they were moved to, and doesn't move rooms for a tunnel", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const plan = tidyDungeon(randomPlan(seed));
      const ordinary = plan.connections.filter(({ kind }) => kind !== "secret");
      const last = plan.rooms.length;
      if (last < 2) continue;
      const before = tidyDungeon({ ...plan, connections: ordinary });
      const fromDoor = { side: DIRECTIONS[seed % 4], offset: seed % 3 };
      const toDoor = { side: DIRECTIONS[(seed + 1) % 4], offset: 1 };
      const tunnel = { ...link(1, last), kind: "secret" as const, fromDoor, toDoor };
      const after = layOutDungeon({ ...before, connections: [...before.connections, tunnel] });
      expect(after.rooms).toEqual(layOutDungeon(before).rooms);
      const { opening, door } = after.corridors.at(-1)!;
      const middle = ({ x, y, horizontal }: typeof door) =>
        horizontal ? { x: x + 0.5, y } : { x, y: y + 0.5 };
      expect(nearestDoor(after.rooms[0], middle(opening))).toEqual(fromDoor);
      expect(nearestDoor(after.rooms[last - 1], middle(door))).toEqual(toDoor);
    }
  });

  it("puts rooms on the side they were asked for", () => {
    const { rooms, corridors } = layOutDungeon({
      minLevel: 1, maxLevel: 4,
      rooms: [room(), room(), room()],
      connections: [link(1, 2), { ...link(3, 1), direction: "north" }],
    });
    expect(rooms[1].x).toBeGreaterThan(rooms[0].x);
    expect(rooms[2].y).toBeGreaterThan(rooms[0].y);
    // Rooms in line are joined by a straight corridor.
    expect(new Set(corridors[0].cells.map(({ y }) => y)).size).toBe(1);
  });

  it("never overlaps rooms and always joins the right ones", () => {
    for (let seed = 1; seed <= 150; seed++) {
      const plan = tidyDungeon(randomPlan(seed));
      const { rooms, corridors, width, height } = layOutDungeon(plan);

      const owners = new Map<string, number>();
      rooms.forEach(({ x, y, width, height }, index) => {
        for (let dx = 0; dx < width; dx++) {
          for (let dy = 0; dy < height; dy++) {
            const key = `${x + dx},${y + dy}`;
            expect(owners.has(key)).toBe(false);
            owners.set(key, index + 1);
          }
        }
      });

      expect(corridors).toHaveLength(plan.connections.length);
      corridors.forEach(({ cells, opening, door }, index) => {
        cells.forEach((cell, at) => {
          expect(owners.has(`${cell.x},${cell.y}`)).toBe(false);
          expect(cell.x >= 0 && cell.y >= 0 && cell.x < width && cell.y < height).toBe(true);
          const next = cells[at + 1];
          if (next) {
            expect(Math.abs(next.x - cell.x) + Math.abs(next.y - cell.y)).toBe(1);
          }
        });
        // One side of each gap is the corridor's end and the other is the room.
        const beside = ({ x, y, horizontal }: typeof door) =>
          owners.get(`${x},${y}`) ??
          owners.get(horizontal ? `${x},${y - 1}` : `${x - 1},${y}`);
        expect(beside(opening)).toBe(plan.connections[index].from);
        expect(beside(door)).toBe(plan.connections[index].to);
      });
    }
  });

  it("walls rooms in, apart from the ways out", () => {
    const layout = layOutDungeon({
      minLevel: 1, maxLevel: 4,
      rooms: [room(3, 3), room(3, 3)],
      connections: [link(1, 2)],
    });
    // Two rooms with 12 sides each, less a gap, and both sides of 3 squares.
    expect(findWalls(layout)).toHaveLength(11 + 11 + 6);
  });
});
