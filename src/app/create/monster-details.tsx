"use client";

import { useState } from "react";
import { EditButton } from "@/lib/components/icon";
import { TextEditor } from "@/lib/components/text-editor";
import { MAX_BIOGRAPHY_LENGTH, MAX_NAME_LENGTH } from "@/lib/monsters/details";
import { saveDetails } from "./actions";

export function MonsterName({
  monsterId,
  name,
  editable,
}: {
  monsterId: string;
  name: string | null;
  /** False until the monster has been stored. */
  editable: boolean;
}) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <div className="w-full max-w-xl">
        <TextEditor
          label="Name"
          value={name ?? ""}
          maxLength={MAX_NAME_LENGTH}
          onSave={async (edited) => {
            await saveDetails(monsterId, { name: edited });
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <h1 className="min-w-0 text-4xl font-bold tracking-wide wrap-anywhere">
        {name ?? "New monster"}
      </h1>
      {editable && <EditButton label="Edit name" onClick={() => setEditing(true)} />}
    </div>
  );
}

export function MonsterBiography({
  monsterId,
  biography,
  editable,
}: {
  monsterId: string;
  biography: string | null;
  /** False until the monster has been stored. */
  editable: boolean;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <>
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Biography</h2>
        {editable && !editing && (
          <EditButton label="Edit biography" onClick={() => setEditing(true)} />
        )}
      </div>
      <hr className="taper" />
      {editing ? (
        <TextEditor
          label="Biography"
          value={biography ?? ""}
          maxLength={MAX_BIOGRAPHY_LENGTH}
          multiline
          onSave={async (edited) => {
            await saveDetails(monsterId, { biography: edited });
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <p className="whitespace-pre-wrap leading-7">
          {biography ?? (
            <span className="text-foreground/60">
              Your monster&apos;s story will appear here.
            </span>
          )}
        </p>
      )}
    </>
  );
}
