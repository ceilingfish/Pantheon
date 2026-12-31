import {
  type Connection,
  DIRECTIONS,
  type Door,
  type DungeonPlan,
  tidyDungeon,
} from "./dungeon";

export interface Cell {
  x: number;
  y: number;
}

export interface PlacedRoom extends Cell {
  width: number;
  height: number;
}

/** One side of a square: along its top if horizontal, otherwise down its left. */
export interface Edge extends Cell {
  horizontal: boolean;
}

export interface Corridor {
  kind: Connection["kind"];
  /** From the first room to the second, not including either. */
  cells: Cell[];
  /** The gap in the first room's wall. */
  opening: Edge;
  /** The gap in the second room's wall, where any door goes. */
  door: Edge;
}

export interface DungeonLayout {
  width: number;
  height: number;
  /** In the same order as the plan's rooms. */
  rooms: PlacedRoom[];
  corridors: Corridor[];
}

/** Clear squares kept between rooms, so there is always a way past them. */
const ROOM_GAP = 2;
const MARGIN = 3;
const TURN_COST = 3;
const SHARED_CORRIDOR_COST = 3;
const PASSING_ROOM_COST = 1;
const SHARED_DOOR_COST = 30;

// In the order of DIRECTIONS.
const STEPS = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

const edgeKey = ({ x, y, horizontal }: Edge) => `${x},${y},${horizontal}`;

/** The edge crossed by leaving a square in a direction. */
const edgeOf = ({ x, y }: Cell, direction: number): Edge => ({
  x: direction === 1 ? x + 1 : x,
  y: direction === 2 ? y + 1 : y,
  horizontal: direction % 2 === 0,
});

/** Finds a place for every room and a corridor for every connection. */
export function layOutDungeon(plan: DungeonPlan): DungeonLayout {
  const { rooms: sizes, connections } = tidyDungeon(plan);
  const placed = placeRooms(sizes, connections);

  // Shift everything so that squares can be numbered from 0.
  const left = Math.min(...placed.map(({ x }) => x)) - MARGIN;
  const top = Math.min(...placed.map(({ y }) => y)) - MARGIN;
  const rooms = placed.map((room) => ({ ...room, x: room.x - left, y: room.y - top }));
  const width = Math.max(...rooms.map((room) => room.x + room.width)) + MARGIN;
  const height = Math.max(...rooms.map((room) => room.y + room.height)) + MARGIN;

  const corridors = routeCorridors(rooms, connections, width, height);
  return { width, height, rooms, corridors };
}

/** The edge a door that was moved by hand is on. */
function doorEdge(room: PlacedRoom, { side, offset }: Door): Edge {
  const horizontal = side === "north" || side === "south";
  const along = Math.min(offset, (horizontal ? room.width : room.height) - 1);
  return {
    x: horizontal ? room.x + along : side === "east" ? room.x + room.width : room.x,
    y: !horizontal ? room.y + along : side === "south" ? room.y + room.height : room.y,
    horizontal,
  };
}

/** The place in a room's walls that is nearest to a point. */
export function nearestDoor({ x, y, width, height }: PlacedRoom, point: Cell): Door {
  const along = (value: number, length: number) =>
    Math.min(length - 1, Math.max(0, Math.floor(value)));
  const [{ side }] = DIRECTIONS.map((side) => {
    const beyond = {
      north: point.y - y,
      south: y + height - point.y,
      west: point.x - x,
      east: x + width - point.x,
    }[side];
    return { side, beyond };
  }).sort((a, b) => a.beyond - b.beyond);
  return {
    side,
    offset:
      side === "north" || side === "south"
        ? along(point.x - x, width)
        : along(point.y - y, height),
  };
}

/** Works outwards from the way in, putting each room next to one already placed. */
function placeRooms(
  sizes: { width: number; height: number }[],
  connections: Connection[],
): PlacedRoom[] {
  const placed: PlacedRoom[] = [];
  placed[0] = { x: 0, y: 0, width: sizes[0].width, height: sizes[0].height };
  const queue = [0];
  const placeAlong = (ways: Connection[]) => {
    for (const parent of queue) {
      for (const { from, to, direction } of ways) {
        if (from - 1 !== parent && to - 1 !== parent) continue;
        const leaving = from - 1 === parent;
        const child = leaving ? to - 1 : from - 1;
        if (placed[child]) continue;
        const wanted = (DIRECTIONS.indexOf(direction) + (leaving ? 0 : 2)) % 4;
        placed[child] = findSpace(placed, placed[parent], sizes[child], wanted);
        queue.push(child);
      }
    }
  };
  // Adding a secret tunnel shouldn't move rooms, so they only count if they must.
  placeAlong(connections.filter(({ kind }) => kind !== "secret"));
  placeAlong(connections);
  return placed;
}

function findSpace(
  placed: PlacedRoom[],
  parent: PlacedRoom,
  { width, height }: { width: number; height: number },
  wanted: number,
): PlacedRoom {
  const others = Object.values(placed);
  const fits = (room: PlacedRoom) =>
    others.every(
      (other) =>
        room.x >= other.x + other.width + ROOM_GAP ||
        other.x >= room.x + room.width + ROOM_GAP ||
        room.y >= other.y + other.height + ROOM_GAP ||
        other.y >= room.y + room.height + ROOM_GAP,
    );

  // Going further out always gets clear of the other rooms in the end.
  for (let gap = ROOM_GAP + 1; ; gap += 2) {
    for (const turn of [0, 1, 3, 2]) {
      const step = STEPS[(wanted + turn) % 4];
      for (const shift of [0, 2, -2, 4, -4]) {
        const along = (start: number, length: number, size: number, way: number) =>
          way === 0
            ? start + Math.floor((length - size) / 2) + shift
            : way > 0
              ? start + length + gap
              : start - gap - size;
        const room = {
          x: along(parent.x, parent.width, width, step.x),
          y: along(parent.y, parent.height, height, step.y),
          width,
          height,
        };
        if (fits(room)) return room;
      }
    }
  }
}

function routeCorridors(
  rooms: PlacedRoom[],
  connections: Connection[],
  width: number,
  height: number,
): Corridor[] {
  /** Which room each square is in, or -1. */
  const owner = new Int16Array(width * height).fill(-1);
  rooms.forEach((room, index) => {
    for (let y = room.y; y < room.y + room.height; y++) {
      owner.fill(index, y * width + room.x, y * width + room.x + room.width);
    }
  });
  const usedCells = new Set<number>();
  const usedEdges = new Set<string>();

  /** Prefers the middle of a wall, and a gap that isn't already taken. */
  const wallCost = (room: PlacedRoom, cell: Cell, edge: Edge) => {
    const middle = edge.horizontal
      ? room.x + (room.width - 1) / 2 - cell.x
      : room.y + (room.height - 1) / 2 - cell.y;
    return (
      Math.floor(Math.abs(middle)) +
      (usedEdges.has(edgeKey(edge)) ? SHARED_DOOR_COST : 0)
    );
  };

  /** Whether a square touches a room that its corridor has no business with. */
  const isPassing = ({ x, y }: Cell, from: number, to: number) =>
    STEPS.some((step) => {
      const room = owner[(y + step.y) * width + x + step.x] ?? -1;
      return room !== -1 && room !== from && room !== to;
    });

  /** Dijkstra's algorithm, where a step's cost depends on the way it's facing. */
  const route = (connection: Connection): Corridor => {
    const { kind, fromDoor, toDoor } = connection;
    const [from, to] = [connection.from - 1, connection.to - 1];
    const fixedOpening = fromDoor && edgeKey(doorEdge(rooms[from], fromDoor));
    const fixedDoor = toDoor && edgeKey(doorEdge(rooms[to], toDoor));
    interface Step {
      cell: Cell;
      facing: number;
      previous?: Step;
      /** Set once the corridor has reached the second room. */
      arriving?: boolean;
    }
    // Costs are small whole numbers, so steps are kept in a list for each cost.
    const byCost: Step[][] = [];
    const add = (cost: number, step: Step) => (byCost[cost] ??= []).push(step);
    const done = new Set<number>();

    const start = rooms[from];
    for (let y = start.y; y < start.y + start.height; y++) {
      for (let x = start.x; x < start.x + start.width; x++) {
        STEPS.forEach((step, facing) => {
          const cell = { x: x + step.x, y: y + step.y };
          if (owner[cell.y * width + cell.x] !== -1) return;
          const edge = edgeOf({ x, y }, facing);
          if (fixedOpening && edgeKey(edge) !== fixedOpening) return;
          add(wallCost(start, { x, y }, edge), { cell, facing });
        });
      }
    }

    for (let cost = 0; cost < byCost.length; cost++) {
      // This list can grow while it is being read.
      for (const step of byCost[cost] ?? []) {
        const { cell, facing } = step;
        if (step.arriving) {
          const steps: Step[] = [];
          for (let at = step.previous; at; at = at.previous) steps.unshift(at);
          const first = steps[0];
          const opening = edgeOf(first.cell, (first.facing + 2) % 4);
          const door = edgeOf(cell, facing);
          return { kind, cells: steps.map((at) => at.cell), opening, door };
        }
        const state = (cell.y * width + cell.x) * 4 + facing;
        if (done.has(state)) continue;
        done.add(state);

        STEPS.forEach(({ x, y }, turned) => {
          if (turned === (facing + 2) % 4) return;
          const next = { x: cell.x + x, y: cell.y + y };
          if (next.x < 0 || next.y < 0 || next.x >= width || next.y >= height) return;
          const index = next.y * width + next.x;
          const turnCost = turned === facing ? 0 : TURN_COST;
          if (owner[index] === to) {
            const edge = edgeOf(cell, turned);
            if (fixedDoor && edgeKey(edge) !== fixedDoor) return;
            const wall = wallCost(rooms[to], next, edge);
            add(cost + turnCost + wall, {
              cell,
              facing: turned,
              previous: step,
              arriving: true,
            });
          } else if (owner[index] === -1) {
            const shared = usedCells.has(index) ? SHARED_CORRIDOR_COST : 0;
            const passing = isPassing(next, from, to) ? PASSING_ROOM_COST : 0;
            add(cost + 1 + turnCost + shared + passing, {
              cell: next,
              facing: turned,
              previous: step,
            });
          }
        });
      }
    }
    throw new Error("No way between two rooms");
  };

  return connections.map((connection) => {
    const corridor = route(connection);
    for (const { x, y } of corridor.cells) usedCells.add(y * width + x);
    usedEdges.add(edgeKey(corridor.opening)).add(edgeKey(corridor.door));
    return corridor;
  });
}

/** Every stretch of wall: where floor meets rock, or a room meets a corridor. */
export function findWalls({ rooms, corridors }: DungeonLayout): Edge[] {
  const areas = new Map<string, number>();
  const cells: Cell[] = [];
  const addCell = (cell: Cell, area: number) => {
    const key = `${cell.x},${cell.y}`;
    if (areas.has(key)) return;
    areas.set(key, area);
    cells.push(cell);
  };
  rooms.forEach((room, index) => {
    for (let y = room.y; y < room.y + room.height; y++) {
      for (let x = room.x; x < room.x + room.width; x++) addCell({ x, y }, index);
    }
  });
  corridors.forEach((corridor) => corridor.cells.forEach((cell) => addCell(cell, -1)));

  const gaps = new Set(
    corridors.flatMap(({ opening, door }) => [edgeKey(opening), edgeKey(door)]),
  );
  const walls = new Map<string, Edge>();
  for (const cell of cells) {
    STEPS.forEach((step, direction) => {
      const edge = edgeOf(cell, direction);
      const beyond = areas.get(`${cell.x + step.x},${cell.y + step.y}`);
      if (beyond !== areas.get(`${cell.x},${cell.y}`) && !gaps.has(edgeKey(edge))) {
        walls.set(edgeKey(edge), edge);
      }
    });
  }
  return [...walls.values()];
}
