"use client";

import { useState } from "react";
import {
  BUTTON,
  EditorForm,
  NumberField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/lib/components/form-fields";
import {
  type Connection,
  DIRECTIONS,
  DOOR_KINDS,
  type DungeonPlan,
  EMPTY_PANTHEON,
  type Feature,
  FEATURE_CREATIONS,
  type FeatureType,
  findFreeSquare,
  LOOK_LABELS,
  MAX_ROOM_FEATURES,
  MAX_ROOM_SIDE,
  MAX_ROOMS,
  MIN_ROOM_SIDE,
  newFeature,
  OBSTACLE_LOOKS,
  type Pantheon,
  type Room,
  ROOM_FEATURES,
  tidyDungeon,
} from "@/lib/creations/dungeon";
import { DOOR_LABELS, DungeonMap, type MapEditing } from "./dungeon-map";
import { FEATURE_LABELS, FeatureIcon } from "./feature-icon";

/** What to ask about each type of feature, besides its name. */
const DESCRIPTION_LABELS: Record<FeatureType, string> = {
  monster: "What it's doing",
  treasure: "Anything else about it",
  trap: "What it does",
  stairs: "Where they lead",
  portal: "Where it leads",
  altar: "What's special about it",
  statue: "What's special about it",
  water: "What's special about it",
  fire: "What's special about it",
  puzzle: "How it works",
  obstacle: "Anything else about it",
};

const opposite = (direction: Connection["direction"]) =>
  DIRECTIONS[(DIRECTIONS.indexOf(direction) + 2) % 4];

/** Edits one room at a time, with a map to drag things around on. */
export function DungeonEditor({
  plan,
  pantheon = EMPTY_PANTHEON,
  onPickCreation,
  onSave,
  onCancel,
}: {
  plan: DungeonPlan;
  pantheon?: Pantheon;
  /** Called with a creation that was put in a room, so it can be given an icon. */
  onPickCreation?: (id: string) => void;
  onSave: (plan: DungeonPlan) => Promise<void>;
  onCancel: () => void;
}) {
  const [edited, setEdited] = useState(() => tidyDungeon(plan));
  const [selected, setSelected] = useState(1);
  const { minLevel, maxLevel, rooms, connections } = edited;
  const tidied = tidyDungeon(edited);
  const room = rooms[selected - 1];
  const { features } = tidied.rooms[selected - 1];

  // These build on the latest plan, as moving something changes two rooms at once.
  const setRoom = (number: number, change: (room: Room) => Partial<Room>) =>
    setEdited((now) => ({
      ...now,
      rooms: now.rooms.map((room, index) =>
        index === number - 1 ? { ...room, ...change(room) } : room,
      ),
    }));
  const setConnection = (connection: Connection, changes: Partial<Connection>) =>
    setEdited((now) => ({
      ...now,
      connections: now.connections.map((other) =>
        other === connection ? { ...other, ...changes } : other,
      ),
    }));
  const setFeature = (index: number, changes: Partial<Feature>) =>
    setRoom(selected, () => ({
      features: features.map((feature, at) =>
        at === index ? { ...feature, ...changes } : feature,
      ),
    }));

  const moveFeature: MapEditing["onMoveFeature"] = (from, { room: to, x, y }) => {
    const moved = { ...tidied.rooms[from.room - 1].features[from.index], x, y };
    setRoom(from.room, () => ({
      features: tidied.rooms[from.room - 1].features.flatMap((feature, index) =>
        index !== from.index ? [feature] : from.room === to ? [moved] : [],
      ),
    }));
    if (from.room !== to) {
      setRoom(to, () => ({ features: [...tidied.rooms[to - 1].features, moved] }));
    }
    setSelected(to);
  };

  function addRoom() {
    const number = rooms.length + 1;
    setEdited({
      ...edited,
      rooms: [
        ...rooms,
        { name: "New room", description: "", width: 5, height: 5, features: [] },
      ],
      connections: [
        ...connections,
        { from: selected, to: number, direction: "east", kind: "open" },
      ],
    });
    setSelected(number);
  }

  function removeRoom() {
    const renumber = (number: number) => (number > selected ? number - 1 : number);
    setEdited({
      ...edited,
      rooms: rooms.filter((_, index) => index !== selected - 1),
      connections: connections
        .filter(({ from, to }) => from !== selected && to !== selected)
        .map((connection) => ({
          ...connection,
          from: renumber(connection.from),
          to: renumber(connection.to),
        })),
    });
    setSelected(Math.max(1, selected - 1));
  }

  /** Rooms that the selected one doesn't have a way to, of the same sort. */
  const unjoined = (secret: boolean) =>
    rooms
      .map((_, index) => index + 1)
      .filter(
        (number) =>
          number !== selected &&
          !connections.some(
            ({ from, to, kind }) =>
              (kind === "secret") === secret &&
              ((from === selected && to === number) || (to === selected && from === number)),
          ),
      );
  const addWay = (kind: Connection["kind"]) =>
    setEdited({
      ...edited,
      connections: [
        ...connections,
        { from: selected, to: unjoined(kind === "secret")[0], direction: "east", kind },
      ],
    });

  const roomOption = (number: number) => ({
    value: number,
    label: `${number}. ${rooms[number - 1].name}`,
  });

  return (
    <EditorForm
      noun="map"
      onSubmit={() =>
        onSave({
          ...tidied,
          rooms: tidied.rooms.map((room) => ({
            ...room,
            name: room.name.trim() || "Unnamed room",
            description: room.description.trim(),
          })),
        })
      }
      onCancel={onCancel}
    >
      <DungeonMap
        plan={tidied}
        pantheon={pantheon}
        editing={{
          selectedRoom: selected,
          onSelectRoom: setSelected,
          onMoveFeature: moveFeature,
          onMoveDoor: (connection, end, door) => setConnection(connection, { [end]: door }),
        }}
      />
      <p className="text-sm text-foreground/75">
        Press a room to change it. Drag anything on the map to move it, even into
        another room. Doors slide around the walls.
      </p>

      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <SelectField
            label="Room to change"
            options={rooms.map((_, index) => roomOption(index + 1))}
            value={selected}
            onChange={(event) => setSelected(Number(event.target.value))}
          />
        </div>
        <button
          type="button"
          onClick={addRoom}
          disabled={rooms.length >= MAX_ROOMS}
          className={BUTTON}
        >
          Add a room
        </button>
      </div>

      {/* The key stops anything half typed being carried over to another room. */}
      <fieldset
        key={selected}
        className="flex min-w-0 flex-col gap-4 rounded-2xl bg-foreground/5 p-4"
      >
        <legend className="float-left mb-1 font-semibold">Room {selected}</legend>
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <TextField
            label="Name"
            required
            value={room.name}
            onChange={(event) => setRoom(selected, () => ({ name: event.target.value }))}
          />
          {(["width", "height"] as const).map((side) => (
            <NumberField
              key={side}
              label={side === "width" ? "Squares wide" : "Squares tall"}
              min={MIN_ROOM_SIDE}
              max={MAX_ROOM_SIDE}
              // An empty box would otherwise turn into a 0 while typing.
              value={room[side] || ""}
              onChange={(event) =>
                setRoom(selected, () => ({ [side]: Number(event.target.value) }))
              }
            />
          ))}
        </div>
        <TextAreaField
          label="What players see"
          rows={2}
          value={room.description}
          onChange={(event) =>
            setRoom(selected, () => ({ description: event.target.value }))
          }
        />

        <h3 className="text-lg font-bold">In this room</h3>
        {features.map((feature, index) => (
          <FeatureCard
            key={index}
            // As typed: tidying would fill a box in again as soon as it was cleared.
            feature={{
              ...feature,
              count: room.features[index].count,
              hitPoints: room.features[index].hitPoints,
            }}
            pantheon={pantheon}
            onChange={(changes) => {
              setFeature(index, changes);
              if (changes.creationId) {
                onPickCreation?.(changes.creationId);
              }
            }}
            onRemove={() =>
              setRoom(selected, () => ({ features: features.filter((_, at) => at !== index) }))
            }
          />
        ))}
        <div role="group" aria-label="Add to this room" className="flex flex-wrap gap-2">
          {ROOM_FEATURES.map((type) => (
            <button
              key={type}
              type="button"
              disabled={features.length >= MAX_ROOM_FEATURES}
              onClick={() =>
                setRoom(selected, () => ({
                  features: [
                    ...features,
                    newFeature(type, findFreeSquare(tidied.rooms[selected - 1], features)),
                  ],
                }))
              }
              className={`flex items-center gap-1.5 ${BUTTON}`}
            >
              <FeatureIcon feature={type} className="size-5" />
              Add {FEATURE_LABELS[type].toLowerCase()}
            </button>
          ))}
        </div>

        <h3 className="text-lg font-bold">Ways out</h3>
        {connections.map((connection, index) => {
          const { from, to, kind, direction } = connection;
          if (from !== selected && to !== selected) return null;
          const leaving = from === selected;
          const other = leaving ? to : from;
          return (
            <div
              key={index}
              className="grid grid-cols-2 items-end gap-3 rounded-2xl bg-foreground/5 p-3"
            >
              <SelectField
                label="Leads to"
                options={[other, ...unjoined(kind === "secret")]
                  .sort((a, b) => a - b)
                  .map(roomOption)}
                value={other}
                onChange={(event) =>
                  setConnection(connection, {
                    [leaving ? "to" : "from"]: Number(event.target.value),
                    // The door was moved to suit the other room.
                    [leaving ? "toDoor" : "fromDoor"]: null,
                  })
                }
              />
              <SelectField
                label="Way through"
                options={DOOR_KINDS.map((value) => ({
                  value,
                  label: value === "secret" ? "Secret tunnel" : DOOR_LABELS[value],
                }))}
                value={kind}
                onChange={(event) =>
                  setConnection(connection, {
                    kind: event.target.value as Connection["kind"],
                  })
                }
              />
              {kind === "secret" ? (
                <p className="self-center text-sm text-foreground/75">
                  Drag the S at either end to move its secret doors.
                </p>
              ) : (
                <SelectField
                  label="Heading"
                  options={DIRECTIONS}
                  value={leaving ? direction : opposite(direction)}
                  onChange={(event) => {
                    const heading = event.target.value as Connection["direction"];
                    setConnection(connection, {
                      direction: leaving ? heading : opposite(heading),
                    });
                  }}
                />
              )}
              <button
                type="button"
                onClick={() =>
                  setEdited({
                    ...edited,
                    connections: connections.filter((other) => other !== connection),
                  })
                }
                className={`justify-self-end ${BUTTON}`}
              >
                Remove
              </button>
            </div>
          );
        })}
        {rooms.length > 1 && (
          <>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => addWay("door")}
                disabled={unjoined(false).length === 0}
                className={BUTTON}
              >
                Add a door
              </button>
              <button
                type="button"
                onClick={() => addWay("secret")}
                disabled={unjoined(true).length === 0}
                className={BUTTON}
              >
                Add a secret tunnel
              </button>
            </div>
            <p className="text-sm text-foreground/75">
              Rooms that can&apos;t be reached are joined to the room before them.
            </p>
            <button type="button" onClick={removeRoom} className={`self-start ${BUTTON}`}>
              Remove room {selected}
            </button>
          </>
        )}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <NumberField
          label="From level"
          value={minLevel || ""}
          onChange={(event) => setEdited({ ...edited, minLevel: Number(event.target.value) })}
        />
        <NumberField
          label="To level"
          value={maxLevel || ""}
          onChange={(event) => setEdited({ ...edited, maxLevel: Number(event.target.value) })}
        />
      </div>
    </EditorForm>
  );
}

function FeatureCard({
  feature: { type, name, description, damage, count, gold, hitPoints, look, creationId },
  pantheon,
  onChange,
  onRemove,
}: {
  feature: Feature;
  pantheon: Pantheon;
  onChange: (changes: Partial<Feature>) => void;
  onRemove: () => void;
}) {
  const label = FEATURE_LABELS[type];
  const kind = FEATURE_CREATIONS[type];
  const creations = kind ? pantheon[kind] : [];
  const chosen = creations.find(({ id }) => id === creationId);

  return (
    <div
      role="group"
      aria-label={label}
      className="flex flex-col gap-3 rounded-2xl bg-foreground/5 p-3"
    >
      <div className="flex items-center gap-2">
        <FeatureIcon feature={type} look={look} picture={chosen?.icon} className="size-8" />
        <strong className="flex-1">{label}</strong>
        {chosen?.drawingIcon && (
          <span role="status" className="text-sm text-foreground/75">
            Drawing its icon…
          </span>
        )}
        <button type="button" onClick={onRemove} className={BUTTON}>
          Remove
        </button>
      </div>
      {creations.length > 0 && (
        <SelectField
          label={type === "monster" ? "Which monster" : "Magic item"}
          options={[
            {
              value: "",
              label: type === "monster" ? "Another monster" : "Something else, or none",
            },
            ...creations.map(({ id, name }) => ({ value: id, label: name })),
          ]}
          value={chosen?.id ?? ""}
          onChange={(event) => {
            const creation = creations.find(({ id }) => id === event.target.value);
            onChange({ creationId: creation?.id ?? null, name: creation?.name ?? "" });
          }}
        />
      )}
      {(kind || type === "trap") && !chosen && (
        <TextField
          label={
            type === "monster" ? "Its name" : type === "trap" ? "Kind of trap" : "Item's name"
          }
          value={name}
          onChange={(event) => onChange({ name: event.target.value })}
        />
      )}
      {type === "obstacle" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <SelectField
              label="Icon"
              options={OBSTACLE_LOOKS.map((value) => ({ value, label: LOOK_LABELS[value] }))}
              value={look}
              onChange={(event) => onChange({ look: event.target.value as Feature["look"] })}
            />
            <NumberField
              label="Hit points"
              value={hitPoints || ""}
              onChange={(event) => onChange({ hitPoints: Number(event.target.value) })}
            />
          </div>
          <TextField
            label="Its name"
            placeholder={LOOK_LABELS[look]}
            value={name}
            onChange={(event) => onChange({ name: event.target.value })}
          />
        </>
      )}
      {type === "monster" && (
        <NumberField
          label="How many"
          value={count || ""}
          onChange={(event) => onChange({ count: Number(event.target.value) })}
        />
      )}
      {type === "treasure" && (
        <NumberField
          label="Gold pieces"
          min={0}
          required={false}
          value={gold || ""}
          onChange={(event) => onChange({ gold: Number(event.target.value) })}
        />
      )}
      <TextAreaField
        label={DESCRIPTION_LABELS[type]}
        rows={1}
        value={description}
        onChange={(event) => onChange({ description: event.target.value })}
      />
      {type === "trap" && (
        <TextField
          label="Damage"
          placeholder="2d10 piercing"
          value={damage}
          onChange={(event) => onChange({ damage: event.target.value })}
        />
      )}
    </div>
  );
}
