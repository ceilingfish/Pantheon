"use client";

import { type FormEvent, type KeyboardEvent, useState } from "react";
import { Speakable } from "./speakable";

const INPUT =
  "w-full rounded-xl border border-foreground/20 bg-background px-3 py-2 outline-none focus:border-foreground/60";

/** A form for one piece of text. The input holds the edit until it is saved. */
export function TextEditor({
  label,
  value,
  maxLength,
  multiline = false,
  onSave,
  onCancel,
}: {
  label: string;
  value: string;
  maxLength: number;
  multiline?: boolean;
  onSave: (value: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [text, setText] = useState(value);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFailed(false);
    try {
      await onSave(text.trim());
    } catch {
      setFailed(true);
    }
    setSaving(false);
  }

  function handleKeyDown(event: KeyboardEvent) {
    // While composing (e.g. Japanese input), Escape dismisses suggestions.
    if (event.key === "Escape" && !event.nativeEvent.isComposing && !saving) {
      onCancel();
    }
  }

  const field = {
    "aria-label": label,
    autoFocus: true,
    value: text,
    maxLength,
    readOnly: saving,
    onKeyDown: handleKeyDown,
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <Speakable label={label}>
        {multiline ? (
          <textarea
            {...field}
            rows={6}
            onChange={(event) => setText(event.target.value)}
            className={`field-sizing-content leading-7 ${INPUT}`}
          />
        ) : (
          <input
            {...field}
            onChange={(event) => setText(event.target.value)}
            className={`text-2xl ${INPUT}`}
          />
        )}
      </Speakable>
      {failed && (
        <p role="alert" className="text-danger">
          Couldn&apos;t save it. Please try again.
        </p>
      )}
      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="h-10 rounded-full border border-foreground/20 px-4 font-medium transition-colors hover:bg-foreground/5 disabled:opacity-40"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving || text.trim() === ""}
          className="h-10 rounded-full bg-foreground px-5 font-medium text-background transition-opacity hover:opacity-85 disabled:opacity-40"
        >
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
