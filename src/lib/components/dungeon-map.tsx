"use client";

import { type KeyboardEvent, type PointerEvent, type SVGProps, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  type Connection,
  describeFeature,
  type Door as DoorPlace,
  type DungeonPlan,
  EMPTY_PANTHEON,
  type Feature,
  findCreation,
  LOOK_LABELS,
  MAX_ROOM_FEATURES,
  type Pantheon,
} from "@/lib/creations/dungeon";
import {
  type Cell,
  type Edge,
  findWalls,
  layOutDungeon,
  nearestDoor,
  type PlacedRoom,
} from "@/lib/creations/dungeon-layout";
import { FEATURE_LABELS, FeatureIcon } from "./feature-icon";

export const DOOR_LABELS: Record<Connection["kind"], string> = {
  open: "Open way",
  door: "Door",
  locked: "Locked door",
  secret: "Secret door",
};

const MIN_ICON_SIZE = 1.2;
const MAX_ICON_SIZE = 2.6;

/** Obstacles fill the square that they block, and no more. */
const OBSTACLE_SIZE = 1;

/** As big as a room's other icons can be without covering anything. */
function iconSize(features: Feature[]) {
  const gaps = features.flatMap((a, index) =>
    features
      .slice(index + 1)
      // Obstacles are often side by side, and never bigger than their squares.
      .filter((b) => a.type !== "obstacle" || b.type !== "obstacle")
      .map((b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))),
  );
  return Math.max(MIN_ICON_SIZE, Math.min(MAX_ICON_SIZE, ...gaps));
}

/** Centres an icon on its square, but keeps it inside the walls. */
function placeIcon(room: PlacedRoom, { x, y }: Feature, size: number) {
  const along = (square: number, length: number) =>
    Math.min(length - size, Math.max(0, square + 0.5 - size / 2));
  return {
    x: room.x + along(x, room.width),
    y: room.y + along(y, room.height),
    width: size,
    height: size,
  };
}

/** Which of a plan's features something is about. */
export interface FeaturePlace {
  /** Counting from 1, like connections do. */
  room: number;
  index: number;
}
export type DoorEnd = "fromDoor" | "toDoor";

/** Lets a map be changed by dragging things around on it. */
export interface MapEditing {
  selectedRoom: number;
  onSelectRoom: (room: number) => void;
  onMoveFeature: (from: FeaturePlace, to: { room: number } & Cell) => void;
  onMoveDoor: (connection: Connection, end: DoorEnd, door: DoorPlace) => void;
}

type Dragging =
  | { kind: "feature"; place: FeaturePlace }
  | { kind: "door"; corridor: number; end: DoorEnd };

const ARROWS: Record<string, Cell> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

const linePath = ({ x, y, horizontal }: Edge) =>
  `M${x} ${y}${horizontal ? "h1" : "v1"}`;

/** A map drawn from a tidied plan, on a grid of 5 ft. squares. */
export function DungeonMap({
  plan,
  pantheon = EMPTY_PANTHEON,
  editing,
}: {
  plan: DungeonPlan;
  pantheon?: Pantheon;
  editing?: MapEditing;
}) {
  const layout = layOutDungeon(plan);
  const { rooms, corridors } = layout;
  const walls = findWalls(layout).map(linePath).join("");
  const squares = (secret: boolean) =>
    corridors
      .filter(({ kind }) => (kind === "secret") === secret)
      .flatMap(({ cells }) => cells.map(({ x, y }) => `M${x} ${y}h1v1h-1z`))
      .join("");
  const passages = squares(false);
  const floor =
    rooms.map(({ x, y, width, height }) => `M${x} ${y}h${width}v${height}h${-width}z`).join("") +
    passages;
  const grid = [
    ...rooms.flatMap(({ x, y, width, height }) => [
      ...Array.from({ length: width - 1 }, (_, i) => `M${x + i + 1} ${y}v${height}`),
      ...Array.from({ length: height - 1 }, (_, i) => `M${x} ${y + i + 1}h${width}`),
    ]),
    passages,
  ].join("");
  const doors = new Set(corridors.map(({ kind }) => kind).filter((kind) => kind !== "open"));

  /** One of everything on the map, by what to call it. */
  const key = new Map(
    plan.rooms.flatMap(({ features }) =>
      features.map((feature) => [
        feature.type === "obstacle" ? LOOK_LABELS[feature.look] : FEATURE_LABELS[feature.type],
        feature,
      ]),
    ),
  );

  const svg = useRef<SVGSVGElement>(null);
  const [dragging, setDragging] = useState<Dragging>();

  function startDragging(event: PointerEvent, what: Dragging) {
    if (event.button !== 0) return;
    svg.current?.setPointerCapture(event.pointerId);
    setDragging(what);
  }

  function drag(event: PointerEvent) {
    const matrix = svg.current?.getScreenCTM();
    if (!editing || !dragging || !matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    if (dragging.kind === "door") {
      const { corridor, end } = dragging;
      const connection = plan.connections[corridor];
      const room = rooms[connection[end === "fromDoor" ? "from" : "to"] - 1];
      moveDoor(corridor, end, nearestDoor(room, point));
      return;
    }
    const inside = rooms.findIndex(
      ({ x, y, width, height }) =>
        point.x >= x && point.x < x + width && point.y >= y && point.y < y + height,
    );
    if (inside === -1) return;
    const moved = moveFeature(dragging.place, {
      room: inside + 1,
      x: Math.floor(point.x - rooms[inside].x),
      y: Math.floor(point.y - rooms[inside].y),
    });
    if (moved) setDragging({ kind: "feature", place: moved });
  }

  /** Returns where the feature now is in the plan, if it could be moved. */
  function moveFeature(from: FeaturePlace, to: { room: number } & Cell) {
    const { features } = plan.rooms[to.room - 1];
    const { width, height } = rooms[to.room - 1];
    const changesRoom = from.room !== to.room;
    if (
      to.x < 0 || to.y < 0 || to.x >= width || to.y >= height ||
      features.some(({ x, y }) => x === to.x && y === to.y) ||
      (changesRoom && features.length >= MAX_ROOM_FEATURES)
    ) {
      return undefined;
    }
    editing?.onMoveFeature(from, to);
    return changesRoom ? { room: to.room, index: features.length } : from;
  }

  function moveDoor(corridor: number, end: DoorEnd, door: DoorPlace) {
    const connection = plan.connections[corridor];
    const now = connection[end];
    if (now?.side === door.side && now.offset === door.offset) return;
    editing?.onMoveDoor(connection, end, door);
  }

  const onArrow = (event: KeyboardEvent, move: (step: Cell) => void) => {
    const step = ARROWS[event.key];
    if (!step) return;
    event.preventDefault();
    move(step);
  };

  /** Makes part of the map something to drag, or move with the arrow keys. */
  const handle = (
    label: string,
    what: Dragging,
    onStep: (step: Cell) => void,
  ): SVGProps<SVGGElement> =>
    editing
      ? {
          role: "button",
          tabIndex: 0,
          "aria-label": `${label}. Drag it, or use the arrow keys`,
          className:
            "cursor-grab touch-none outline-none [&>.halo]:opacity-0 hover:[&>.halo]:opacity-30 focus-visible:[&>.halo]:opacity-60",
          onPointerDown: (event) => startDragging(event, what),
          onKeyDown: (event) => onArrow(event, onStep),
        }
      : {};

  const drawDoor = (corridor: number, end: DoorEnd, edge: Edge) => {
    const { kind, from, to } = plan.connections[corridor];
    const room = end === "fromDoor" ? from : to;
    const step = ({ x, y }: Cell) => {
      const placed = rooms[room - 1];
      const now = nearestDoor(placed, {
        x: edge.horizontal ? edge.x + 0.5 : edge.x,
        y: edge.horizontal ? edge.y : edge.y + 0.5,
      });
      const length = edge.horizontal ? placed.width : placed.height;
      const offset = now.offset + (edge.horizontal ? x : y);
      if (offset >= 0 && offset < length) moveDoor(corridor, end, { ...now, offset });
    };
    return (
      <g
        key={`${corridor}-${end}`}
        {...handle(
          `${DOOR_LABELS[kind]} of room ${room}, to room ${end === "fromDoor" ? to : from}`,
          { kind: "door", corridor, end },
          step,
        )}
      >
        {editing && (
          <circle
            cx={edge.horizontal ? edge.x + 0.5 : edge.x}
            cy={edge.horizontal ? edge.y : edge.y + 0.5}
            r={1}
            className="halo fill-accent"
          />
        )}
        <Door edge={edge} kind={kind} />
      </g>
    );
  };

  return (
    <figure className="flex flex-col gap-3">
      <svg
        ref={svg}
        role={editing ? "group" : "img"}
        aria-label={`Map of ${rooms.length} ${rooms.length === 1 ? "room" : "rooms"}, described below`}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        className={`max-h-[70dvh] w-full rounded bg-foreground/85 ${dragging ? "cursor-grabbing select-none" : ""}`}
        // Each move starts from what the last one drew, so it has to be drawn first.
        onPointerMove={dragging && ((event) => flushSync(() => drag(event)))}
        onPointerUp={() => setDragging(undefined)}
        onPointerCancel={() => setDragging(undefined)}
      >
        <path d={squares(true)} className="fill-background/40" />
        <path d={floor} className="fill-background" />
        <path d={grid} className="fill-none stroke-foreground/20" strokeWidth={0.04} />
        {editing &&
          rooms.map((room, index) => (
            <rect
              key={index}
              x={room.x}
              y={room.y}
              width={room.width}
              height={room.height}
              className={`cursor-pointer ${editing.selectedRoom === index + 1 ? "fill-accent/20" : "fill-transparent hover:fill-accent/10"}`}
              onClick={() => editing.onSelectRoom(index + 1)}
            />
          ))}
        <path
          d={walls}
          className="pointer-events-none fill-none stroke-foreground"
          strokeWidth={0.2}
          strokeLinecap="square"
        />
        {corridors.map(({ opening, door, kind }, index) =>
          kind === "open" ? null : (
            <g key={index}>
              {kind === "secret" && drawDoor(index, "fromDoor", opening)}
              {drawDoor(index, "toDoor", door)}
            </g>
          ),
        )}
        {rooms.map((room, roomIndex) => {
          const { features } = plan.rooms[roomIndex];
          const roomSize = iconSize(features);
          return (
            <g key={roomIndex}>
              {features.map((feature, index) => {
                const size = feature.type === "obstacle" ? OBSTACLE_SIZE : roomSize;
                const place = placeIcon(room, feature, size);
                const from = { room: roomIndex + 1, index };
                const title = describeFeature(feature).title;
                const label = title
                  ? `${FEATURE_LABELS[feature.type]}: ${title}`
                  : FEATURE_LABELS[feature.type];
                return (
                  <g
                    key={index}
                    {...handle(
                      `${label}, in room ${roomIndex + 1}`,
                      { kind: "feature", place: from },
                      ({ x, y }) =>
                        moveFeature(from, {
                          room: roomIndex + 1,
                          x: feature.x + x,
                          y: feature.y + y,
                        }),
                    )}
                  >
                    <title>{label}</title>
                    {editing && <rect {...place} rx={0.3} className="halo fill-accent" />}
                    <FeatureIcon
                      feature={feature.type}
                      look={feature.look}
                      picture={findCreation(feature, pantheon)?.icon}
                      {...place}
                    />
                    {feature.type === "monster" && feature.count > 1 && (
                      <text
                        x={place.x + size + 0.8}
                        y={place.y + size + 0.4}
                        fontSize={Math.max(0.9, size * 0.45)}
                        textAnchor="end"
                        strokeWidth={0.3}
                        paintOrder="stroke"
                        className="fill-foreground stroke-background font-bold"
                      >
                        ×{feature.count}
                      </text>
                    )}
                  </g>
                );
              })}
              {/* Outlined, in case something has been put behind it. */}
              <text
                x={room.x + 0.65}
                y={room.y + 0.7}
                fontSize={1}
                textAnchor="middle"
                dominantBaseline="central"
                strokeWidth={0.2}
                paintOrder="stroke"
                className="engraved pointer-events-none fill-accent stroke-background font-bold"
              >
                {roomIndex + 1}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-foreground/75">
        <span>Room 1 is the way in. Each square is 5 ft.</span>
        {[...doors].map((kind) => (
          <span key={kind} className="flex items-center gap-1">
            <svg aria-hidden viewBox="-0.2 -0.5 1.4 1" className="h-4 w-6">
              <Door edge={{ x: 0, y: 0, horizontal: true }} kind={kind} />
            </svg>
            {DOOR_LABELS[kind]}
          </span>
        ))}
        {[...key].map(([label, { type, look }]) => (
          <span key={label} className="flex items-center gap-1">
            <FeatureIcon feature={type} look={look} className="size-5" />
            {label}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}

function Door({ edge, kind }: { edge: Edge; kind: Connection["kind"] }) {
  if (kind === "open") return null;
  const { x, y, horizontal } = edge;
  if (kind === "secret") {
    // Drawn as wall, because that's what it looks like, with the usual S.
    return (
      <>
        <path d={linePath(edge)} className="stroke-foreground" strokeWidth={0.2} />
        <text
          x={horizontal ? x + 0.5 : x}
          y={horizontal ? y : y + 0.5}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={1.4}
          strokeWidth={0.3}
          paintOrder="stroke"
          className="fill-accent stroke-background font-bold"
        >
          S
        </text>
      </>
    );
  }
  return (
    <rect
      x={horizontal ? x + 0.1 : x - 0.2}
      y={horizontal ? y - 0.2 : y + 0.1}
      width={horizontal ? 0.8 : 0.4}
      height={horizontal ? 0.4 : 0.8}
      strokeWidth={0.1}
      className={`stroke-foreground ${kind === "locked" ? "fill-accent" : "fill-background"}`}
    />
  );
}
