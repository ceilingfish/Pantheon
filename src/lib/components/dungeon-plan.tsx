import Link from "next/link";
import {
  describeFeature,
  describeLevels,
  type DungeonPlan,
  EMPTY_PANTHEON,
  type Feature,
  FEATURE_CREATIONS,
  findCreation,
  type Pantheon,
  tidyDungeon,
} from "@/lib/creations/dungeon";
import { creationHref } from "@/lib/creations/kinds";
import { DOOR_LABELS, DungeonMap } from "./dungeon-map";
import { FEATURE_LABELS, FeatureIcon } from "./feature-icon";

/** A creation may have been renamed since it was put in the dungeon. */
const withCurrentNames = (plan: DungeonPlan, pantheon: Pantheon): DungeonPlan => ({
  ...plan,
  rooms: plan.rooms.map((room) => ({
    ...room,
    features: room.features.map((feature) => {
      const creation = findCreation(feature, pantheon);
      return creation ? { ...feature, name: creation.name } : feature;
    }),
  })),
});

function FeatureNote({ feature, pantheon }: { feature: Feature; pantheon: Pantheon }) {
  const { type, look, creationId } = feature;
  const { title, detail } = describeFeature(feature);
  const kind = FEATURE_CREATIONS[type];
  const heading = title || FEATURE_LABELS[type];
  return (
    <li className="flex gap-2">
      <FeatureIcon
        feature={type}
        look={look}
        picture={findCreation(feature, pantheon)?.icon}
        className="size-7 shrink-0"
      />
      <p className="min-w-0 wrap-anywhere">
        {kind && creationId ? (
          <Link href={creationHref(kind, creationId)} className="font-bold underline">
            {heading}
          </Link>
        ) : (
          <strong>{heading}</strong>
        )}
        {detail && `: ${detail}`}
      </p>
    </li>
  );
}

/** The map, followed by notes on each room for the Dungeon Master. */
export function DungeonPlanView({
  plan,
  pantheon = EMPTY_PANTHEON,
}: {
  plan: DungeonPlan;
  pantheon?: Pantheon;
}) {
  const tidied = tidyDungeon(withCurrentNames(plan, pantheon));
  const { rooms, connections } = tidied;

  return (
    <div className="flex flex-col gap-5">
      <p className="text-lg italic text-foreground/80">{describeLevels(tidied)}</p>
      <DungeonMap plan={tidied} pantheon={pantheon} />
      <hr className="taper" />
      <ol className="flex flex-col gap-5">
        {rooms.map(({ name, description, features }, index) => {
          const number = index + 1;
          const exits = connections.flatMap(({ from, to, kind }) =>
            from === number
              ? [{ room: to, kind }]
              : to === number
                ? [{ room: from, kind }]
                : [],
          );
          return (
            <li key={index} className="flex flex-col gap-1">
              <h3 className="text-lg font-bold">
                {number}. {name}
              </h3>
              <p className="whitespace-pre-wrap leading-7">{description}</p>
              {features.length > 0 && (
                <ul className="my-1 flex flex-col gap-1.5">
                  {features.map((feature, at) => (
                    <FeatureNote key={at} feature={feature} pantheon={pantheon} />
                  ))}
                </ul>
              )}
              {exits.length > 0 && (
                <p className="text-sm text-foreground/75">
                  Leads to{" "}
                  {exits
                    .map(({ room, kind }) =>
                      kind === "open"
                        ? `room ${room}`
                        : `room ${room} (${DOOR_LABELS[kind].toLowerCase()})`,
                    )
                    .join(", ")}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
