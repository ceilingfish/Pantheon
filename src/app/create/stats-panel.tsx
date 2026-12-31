"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DungeonEditor } from "@/lib/components/dungeon-editor";
import { DungeonPlanView } from "@/lib/components/dungeon-plan";
import { EditButton } from "@/lib/components/icon";
import { SpellBlock } from "@/lib/components/spell-block";
import { SpellEditor } from "@/lib/components/spell-editor";
import { StatBlock } from "@/lib/components/stat-block";
import { StatEditor } from "@/lib/components/stat-editor";
import { WeaponBlock } from "@/lib/components/weapon-block";
import { WeaponEditor } from "@/lib/components/weapon-editor";
import type { Pantheon } from "@/lib/creations/dungeon";
import { KIND_TEXT, type KindWithStats, type Stats } from "@/lib/creations/kinds";
import { prepareIcon, saveStats } from "./actions";

const POLL_MS = 3000;

export function StatsPanel({
  creationId,
  creation,
  pantheon,
}: {
  creationId: string;
  creation: KindWithStats;
  /** What can be put in a dungeon. */
  pantheon?: Pantheon;
}) {
  const [editing, setEditing] = useState(false);
  const router = useRouter();
  const drawingIcons = 
    pantheon &&
    Object.values(pantheon)
      .flat()
      .some(({ drawingIcon }) => drawingIcon);

  // Icons are drawn on the server in the background, so check until they're done.
  useEffect(() => {
    if (!drawingIcons) return;
    const timer = setInterval(() => router.refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [drawingIcons, router]);

  const { stats: heading, statsWaiting } = KIND_TEXT[creation.kind];

  return (
    <>
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">{heading}</h2>
        {creation.stats && !editing && (
          <EditButton
            label={`Edit ${heading.toLowerCase()}`}
            onClick={() => setEditing(true)}
          />
        )}
      </div>
      {!creation.stats ? (
        <p className="text-foreground/60">{statsWaiting}</p>
      ) : editing ? (
        <Editor
          creation={creation}
          pantheon={pantheon}
          onSave={async (stats) => {
            await saveStats(creationId, stats);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <Display creation={creation} pantheon={pantheon} />
      )}
    </>
  );
}

function Display({
  creation: { kind, stats },
  pantheon,
}: {
  creation: KindWithStats;
  pantheon?: Pantheon;
}) {
  if (!stats) return null;
  switch (kind) {
    case "monster":
      return <StatBlock stats={stats} />;
    case "weapon":
      return <WeaponBlock stats={stats} />;
    case "spell":
      return <SpellBlock stats={stats} />;
    case "dungeon":
      return <DungeonPlanView plan={stats} pantheon={pantheon} />;
  }
}

function Editor({
  creation: { kind, stats },
  pantheon,
  ...props
}: {
  creation: KindWithStats;
  pantheon?: Pantheon;
  onSave: (stats: Stats) => Promise<void>;
  onCancel: () => void;
}) {
  if (!stats) return null;
  switch (kind) {
    case "monster":
      return <StatEditor stats={stats} {...props} />;
    case "weapon":
      return <WeaponEditor stats={stats} {...props} />;
    case "spell":
      return <SpellEditor stats={stats} {...props} />;
    case "dungeon":
      return (
        <DungeonEditor
          plan={stats}
          pantheon={pantheon}
          onPickCreation={prepareIcon}
          {...props}
        />
      );
  }
}
