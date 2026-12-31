import { z } from "zod";

export const DOOR_KINDS = ["open", "door", "locked", "secret"] as const;
export const DIRECTIONS = ["north", "east", "south", "west"] as const;
export const ROOM_FEATURES = [
  "treasure",
  "monster",
  "trap",
  "stairs",
  "portal",
  "altar",
  "statue",
  "water",
  "fire",
  "puzzle",
  "obstacle",
] as const;
/** What an obstacle can be made of, which decides its icon. */
export const OBSTACLE_LOOKS = [
  "rubble",
  "boulder",
  "vines",
  "ice",
  "web",
  "logs",
  "crates",
] as const;
export const DEFAULT_HIT_POINTS = 20;

export const MIN_ROOM_SIDE = 3;
export const MAX_ROOM_SIDE = 12;
export const MAX_ROOM_FEATURES = 8;
export const MAX_ROOMS = 40;

const side = (name: string) =>
  z
    .int()
    .describe(
      `${name} in 5 ft. squares, from ${MIN_ROOM_SIDE} to ${MAX_ROOM_SIDE}. Vary the sizes`,
    );
const roomNumber = z.int().describe("A room's place in rooms, counting from 1");

const featureSchema = z.object({
  type: z.enum(ROOM_FEATURES),
  name: z
    .string()
    .describe(
      "monster: which creature. treasure: the magic item in it, or empty if there is none. trap: what kind of trap. obstacle: what it is, if its look doesn't say enough. Otherwise empty",
    ),
  description: z
    .string()
    .describe(
      "monster: what it is doing. trap: what sets it off, how it is noticed and what it does, with DCs. stairs or portal: where it leads. obstacle: what is behind it, and anything that destroys it faster or can't harm it. Otherwise anything a Dungeon Master needs to know, or empty",
    ),
  damage: z
    .string()
    .describe("trap: dice and type, e.g. 2d10 piercing. Empty for anything else, or if it does none"),
  count: z
    .int()
    .min(1)
    .describe("monster: how many of them there are, e.g. 10 for a horde of ten. 1 for anything else"),
  gold: z.int().min(0).describe("treasure: how many gold pieces. 0 for anything else"),
  hitPoints: z
    .int()
    .min(0)
    .describe("obstacle: how much damage destroys it, at least 1. 0 for anything else"),
  look: z
    .enum(OBSTACLE_LOOKS)
    .describe("obstacle: which icon it has on the map. rubble for anything else"),
  x: z.int().describe("Squares from the room's west wall, from 0 to width - 1"),
  y: z.int().describe("Squares from the room's north wall, from 0 to height - 1"),
});

const connectionSchema = z.object({
  from: roomNumber,
  to: roomNumber,
  direction: z.enum(DIRECTIONS).describe("Which way it leaves from"),
  kind: z.enum(DOOR_KINDS).describe("secret is a hidden tunnel with a secret door at each end"),
});

const planSchema = <F extends z.ZodType, C extends z.ZodType>(feature: F, connection: C) =>
  z.object({
    minLevel: z.int().min(1).describe("The lowest character level it suits"),
    maxLevel: z.int().min(1).describe("The highest character level it suits"),
    rooms: z
      .array(
        z.object({
          name: z
            .string()
            .describe("Without a number, because the app numbers the rooms"),
          description: z
            .string()
            .describe(
              "What players see and what is going on. Details of monsters, treasure and traps go in features",
            ),
          width: side("East to west"),
          height: side("North to south"),
          features: z
            .array(feature)
            .describe(
              `Each thing in the room, drawn on the map where it is. At most ${MAX_ROOM_FEATURES}, often one to three`,
            ),
        }),
      )
      .min(1)
      .describe("The first room is the way in"),
    connections: z
      .array(connection)
      .describe(
        "The corridors. Every room must be reachable. Include branches and a loop, not just one line of rooms",
      ),
  });

/** The AI decides what is in a dungeon and what joins up; the app draws it. */
export const dungeonPlanSchema = planSchema(featureSchema, connectionSchema);

/** Where a door is, when it has been moved by hand. */
const doorSchema = z.object({
  side: z.enum(DIRECTIONS),
  /** Squares from the west or north end of that wall. */
  offset: z.int().min(0),
});

/** What is stored: the AI's plan, and what only the app knows about it. */
export const storedPlanSchema = planSchema(
  featureSchema.extend({
    /** The monster or weapon this is, if it's from the pantheon. */
    creationId: z.uuid().nullish(),
  }),
  connectionSchema.extend({
    fromDoor: doorSchema.nullish(),
    toDoor: doorSchema.nullish(),
  }),
);

export type DungeonPlan = z.infer<typeof storedPlanSchema>;
export type Room = DungeonPlan["rooms"][number];
export type Feature = Room["features"][number];
export type FeatureType = Feature["type"];
export type ObstacleLook = Feature["look"];
export type Connection = DungeonPlan["connections"][number];
export type Door = z.infer<typeof doorSchema>;

/** Creations that can be put in a dungeon. */
export interface PantheonEntry {
  id: string;
  name: string;
  /** The picture whose icon to show, once it has one. */
  icon?: string;
  drawingIcon?: boolean;
}
export type Pantheon = Record<"monster" | "weapon", PantheonEntry[]>;
export const EMPTY_PANTHEON: Pantheon = { monster: [], weapon: [] };

/** Which creations each type of feature can be. */
export const FEATURE_CREATIONS: Partial<Record<FeatureType, keyof Pantheon>> = {
  monster: "monster",
  treasure: "weapon",
};

export const describeLevels = ({ minLevel, maxLevel }: DungeonPlan) =>
  minLevel === maxLevel ? `Level ${minLevel}` : `Levels ${minLevel} to ${maxLevel}`;

const clampSide = (value: number) =>
  Math.min(MAX_ROOM_SIDE, Math.max(MIN_ROOM_SIDE, value));

/** The AI often numbers rooms itself, as in "2. Armoury" or "Room 2: Armoury". */
const withoutNumber = (name: string) =>
  name.replace(/^\s*(?:room\s+)?\d+\s*[.):–—-]\s+(?=\S)/i, "");

/** The creation a feature is, if it's from the pantheon. */
export function findCreation({ type, creationId }: Feature, pantheon: Pantheon) {
  const kind = FEATURE_CREATIONS[type];
  return kind && creationId
    ? pantheon[kind].find(({ id }) => id === creationId)
    : undefined;
}

type Square = Pick<Feature, "x" | "y">;
type Size = Pick<Room, "width" | "height">;

const distance = (a: Square, b: Square) =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** The free square nearest to another, or the middle, with space around it if possible. */
export function findFreeSquare({ width, height }: Size, taken: Square[], near?: Square): Square {
  const { x, y } = near ?? { x: (width - 1) / 2, y: (height - 1) / 2 };
  const squares = Array.from({ length: width * height }, (_, index) => ({
    x: index % width,
    y: Math.floor(index / width),
  }))
    // The room's number is in the first square.
    .slice(1)
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
  const free = (gap: number) =>
    squares.find((square) => taken.every((other) => distance(square, other) >= gap));
  return free(3) ?? free(2) ?? free(1) ?? squares[0];
}

export const LOOK_LABELS: Record<ObstacleLook, string> = {
  rubble: "Rubble",
  boulder: "Boulder",
  vines: "Vines",
  ice: "Ice",
  web: "Web",
  logs: "Logs",
  crates: "Crates",
};

/** What a feature is and what to know about it, in a few words. */
export function describeFeature(feature: Feature) {
  const { type, name, description, damage, count, gold, hitPoints, look } = feature;
  if (type === "obstacle") {
    const points = `${hitPoints.toLocaleString("en")} hit ${hitPoints === 1 ? "point" : "points"}`;
    return {
      title: `${name.trim() || LOOK_LABELS[look]} (${points})`,
      detail: description.trim(),
    };
  }
  const group = type === "monster" && count > 1 ? `${count} × ` : "";
  const coins = type === "treasure" && gold > 0 && `${gold.toLocaleString("en")} gold pieces`;
  return {
    title:
      group + (name.trim() || (group && "Monster")) + (name.trim() && coins ? " and " : "") + (coins || ""),
    detail: [description.trim(), type === "trap" && damage.trim() && `Damage: ${damage.trim()}`]
      .filter(Boolean)
      .join(" "),
  };
}

export const newFeature = (type: FeatureType, square: Square): Feature => ({
  type,
  name: "",
  description: "",
  damage: "",
  count: 1,
  gold: 0,
  hitPoints: type === "obstacle" ? DEFAULT_HIT_POINTS : 0,
  look: "rubble",
  ...square,
});

/** Keeps features inside their room, and out of each other's squares. */
function placeFeatures(size: Size, features: (Feature | FeatureType)[]): Feature[] {
  const placed: Feature[] = [];
  for (const feature of features.slice(0, MAX_ROOM_FEATURES)) {
    // Features were once only types, and older dungeons are stored that way.
    if (typeof feature === "string") {
      placed.push(newFeature(feature, findFreeSquare(size, placed)));
      continue;
    }
    const wanted = {
      x: Math.min(size.width - 1, Math.max(0, feature.x)),
      y: Math.min(size.height - 1, Math.max(0, feature.y)),
    };
    const clear = placed.every((other) => distance(wanted, other) > 0);
    // Dungeons stored before monsters could be counted don't have a count.
    const count = Math.max(1, feature.count || 1);
    // Nor do those stored before there were obstacles have these.
    const hitPoints =
      feature.type === "obstacle" ? Math.max(1, feature.hitPoints || DEFAULT_HIT_POINTS) : 0;
    const look = feature.look ?? "rubble";
    placed.push({
      ...feature,
      count,
      hitPoints,
      look,
      ...(clear ? wanted : findFreeSquare(size, placed, wanted)),
    });
  }
  return placed;
}

const sameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Puts back what the AI isn't shown when it rewrites a plan: which features are
 * from the pantheon, and doors that were moved by hand.
 */
export function restoreHandmade(
  plan: DungeonPlan,
  previous: DungeonPlan | null,
  pantheon: Pantheon,
): DungeonPlan {
  const before = previous?.rooms.flatMap(({ features }) => features) ?? [];
  const findId = ({ type, name }: Feature) => {
    const kind = FEATURE_CREATIONS[type];
    if (!kind || !name.trim()) return null;
    return (
      pantheon[kind].find((creation) => sameName(creation.name, name))?.id ??
      before.find((old) => old.type === type && sameName(old.name, name))?.creationId ??
      null
    );
  };
  const sameRoom = (number: number) => {
    const [now, then] = [plan.rooms[number - 1], previous?.rooms[number - 1]];
    return now && then && sameName(withoutNumber(now.name), withoutNumber(then.name));
  };
  return {
    ...plan,
    rooms: plan.rooms.map((room) => ({
      ...room,
      features: room.features.map((feature) => ({
        ...feature,
        creationId: findId(feature),
      })),
    })),
    connections: plan.connections.map((connection) => {
      const { from, to, kind } = connection;
      const old = previous?.connections.find(
        (other) => other.from === from && other.to === to && other.kind === kind,
      );
      if (!old || !sameRoom(from) || !sameRoom(to)) return connection;
      return { ...connection, fromDoor: old.fromDoor, toDoor: old.toDoor };
    }),
  };
}

/** Fixes what a plan can get wrong, so that every room can be drawn and reached. */
export function tidyDungeon(plan: DungeonPlan): DungeonPlan {
  const rooms = plan.rooms.slice(0, MAX_ROOMS).map((room) => {
    const size = { width: clampSide(room.width), height: clampSide(room.height) };
    return {
      ...room,
      ...size,
      name: withoutNumber(room.name),
      features: placeFeatures(size, room.features),
    };
  });

  const seen = new Set<string>();
  const connections = plan.connections.filter(({ from, to, kind }) => {
    // Two rooms can have a secret tunnel as well as an ordinary way between them.
    const key = `${Math.min(from, to)}-${Math.max(from, to)}-${kind === "secret"}`;
    const valid =
      from !== to &&
      [from, to].every((room) => room >= 1 && room <= rooms.length);
    if (!valid || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Join anything cut off to the room before it, which is reachable by then.
  const reached = new Set<number>();
  const reach = (room: number) => {
    if (reached.has(room)) return;
    reached.add(room);
    for (const { from, to } of connections) {
      if (from === room) reach(to);
      if (to === room) reach(from);
    }
  };
  reach(1);
  for (let room = 2; room <= rooms.length; room++) {
    if (reached.has(room)) continue;
    connections.push({ from: room - 1, to: room, direction: "east", kind: "open" });
    reach(room);
  }
  return {
    minLevel: Math.min(plan.minLevel, plan.maxLevel),
    maxLevel: Math.max(plan.minLevel, plan.maxLevel),
    rooms,
    connections,
  };
}
