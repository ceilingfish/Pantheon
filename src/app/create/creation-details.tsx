"use client";

import { useState } from "react";
import { EditButton } from "@/lib/components/icon";
import { type Kind, KIND_TEXT } from "@/lib/creations/kinds";
import { TextEditor } from "@/lib/components/text-editor";
import { MAX_BIOGRAPHY_LENGTH, MAX_NAME_LENGTH } from "@/lib/monsters/details";
import { saveDetails } from "./actions";

export function CreationName({
  creationId,
  kind,
  name,
  editable,
}: {
  creationId: string;
  kind: Kind;
  name: string | null;
  /** False until the creation has been stored. */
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
            await saveDetails(creationId, { name: edited });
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
        {name ?? `New ${kind}`}
      </h1>
      {editable && <EditButton label="Edit name" onClick={() => setEditing(true)} />}
    </div>
  );
}

export function CreationStory({
  creationId,
  kind,
  story,
  editable,
}: {
  creationId: string;
  kind: Kind;
  story: string | null;
  /** False until the creation has been stored. */
  editable: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const { story: heading, storyWaiting } = KIND_TEXT[kind];

  return (
    <>
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">{heading}</h2>
        {editable && !editing && (
          <EditButton label={`Edit ${heading.toLowerCase()}`} onClick={() => setEditing(true)} />
        )}
      </div>
      <hr className="taper" />
      {editing ? (
        <TextEditor
          label={heading}
          value={story ?? ""}
          maxLength={MAX_BIOGRAPHY_LENGTH}
          multiline
          onSave={async (edited) => {
            await saveDetails(creationId, { biography: edited });
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <p className="whitespace-pre-wrap leading-7">
          {story ?? (
            <span className="text-foreground/60">{storyWaiting}</span>
          )}
        </p>
      )}
    </>
  );
}
