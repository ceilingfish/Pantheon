"use client";

import { useState } from "react";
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
        <h2 className="text-xl font-semibold">Stats</h2>
        {!editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="h-10 rounded-full border border-foreground/20 px-4 font-medium transition-colors hover:bg-foreground/5"
          >
            Edit stats
          </button>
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
