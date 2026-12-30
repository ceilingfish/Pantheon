"use client";

import { useState } from "react";
import { EditButton } from "@/lib/components/icon";
import { StatBlock } from "@/lib/components/stat-block";
import { StatEditor } from "@/lib/components/stat-editor";
import type { MonsterStats } from "@/lib/monsters/stats";
import { saveStats } from "./actions";

export function MonsterStatsPanel({
  monsterId,
  stats,
}: {
  monsterId: string;
  stats: MonsterStats;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <>
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Stats</h2>
        {!editing && (
          <EditButton label="Edit stats" onClick={() => setEditing(true)} />
        )}
      </div>
      {editing ? (
        <StatEditor
          stats={stats}
          onSave={async (edited) => {
            await saveStats(monsterId, edited);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <StatBlock stats={stats} />
      )}
    </>
  );
}
