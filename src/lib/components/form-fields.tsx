"use client";

import { type ComponentProps, type FormEvent, type ReactNode, useId, useState } from "react";
import { Speakable } from "./speakable";

export const INPUT =
  "w-full rounded-xl border border-foreground/20 bg-background px-3 py-2 outline-none focus:border-foreground/60";
export const BUTTON =
  "h-10 rounded-full border border-foreground/20 px-4 font-medium transition-colors hover:bg-foreground/5 disabled:opacity-40";

interface Feature {
  name: string;
  description: string;
}

/** The form around an editor's fields, with its buttons and what went wrong. */
export function EditorForm({
  noun,
  onSubmit,
  onCancel,
  children,
}: {
  noun: string;
  onSubmit: (form: HTMLFormElement) => Promise<void>;
  onCancel: () => void;
  children: ReactNode;
}) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setFailed(false);
    try {
      await onSubmit(form);
    } catch {
      setFailed(true);
    }
    setSaving(false);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      {children}
      {failed && (
        <p role="alert" className="text-danger">
          Couldn&apos;t save the {noun}. Check everything and try again.
        </p>
      )}
      <div className="sticky -bottom-3 -mx-3 flex justify-end gap-3 rounded-xl bg-background p-3">
        <button type="button" onClick={onCancel} disabled={saving} className={BUTTON}>
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="h-10 rounded-full bg-foreground px-5 font-medium text-background transition-opacity hover:opacity-85 disabled:opacity-40"
        >
          {saving ? "Saving…" : `Save ${noun}`}
        </button>
      </div>
    </form>
  );
}

/** Reads what was entered in FeatureFields. */
export function readFeatures(data: FormData, kind: string): Feature[] {
  const descriptions = data.getAll(`${kind}.description`);
  return data.getAll(`${kind}.name`).map((name, index) => ({
    name: String(name).trim(),
    description: String(descriptions[index]).trim(),
  }));
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-sm text-foreground/70">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

type FieldProps = { label: string } & ComponentProps<"input">;

export function TextField({ label, ...props }: FieldProps) {
  return (
    <Field label={label}>
      {(id) => (
        <Speakable label={label}>
          <input id={id} className={INPUT} {...props} />
        </Speakable>
      )}
    </Field>
  );
}

export function TextAreaField({
  label,
  className = "",
  ...props
}: { label: string } & ComponentProps<"textarea">) {
  return (
    <Field label={label}>
      {(id) => (
        <Speakable label={label}>
          <textarea id={id} className={`field-sizing-content ${INPUT} ${className}`} {...props} />
        </Speakable>
      )}
    </Field>
  );
}

export function NumberField({ label, ...props }: FieldProps) {
  return (
    <Field label={label}>
      {(id) => (
        <input id={id} type="number" min={1} step={1} required className={INPUT} {...props} />
      )}
    </Field>
  );
}

type Option = string | { value: string | number; label: string };

export function SelectField({
  label,
  options,
  ...props
}: { label: string; options: readonly Option[] } & ComponentProps<"select">) {
  return (
    <Field label={label}>
      {(id) => (
        <select id={id} className={INPUT} {...props}>
          {options.map((option) => {
            const { value, label } =
              typeof option === "string" ? { value: option, label: option } : option;
            return (
              <option key={value} value={value}>
                {label}
              </option>
            );
          })}
        </select>
      )}
    </Field>
  );
}

export function FeatureFields({
  title,
  kind,
  items,
}: {
  title: string;
  /** Starts the names of the inputs; see readFeatures. */
  kind: string;
  items: Feature[];
}) {
  const [rows, setRows] = useState(() =>
    items.map((item, key) => ({ ...item, key })),
  );

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 font-semibold">{title}</legend>
      {rows.map(({ key, name, description }) => (
        <div key={key} className="flex flex-col gap-2 rounded-2xl bg-foreground/5 p-3">
          <div className="flex gap-2">
            <Speakable label="Name">
              <input
                name={`${kind}.name`}
                aria-label="Name"
                placeholder="Name"
                defaultValue={name}
                required
                className={INPUT}
              />
            </Speakable>
            <button
              type="button"
              onClick={() => setRows(rows.filter((row) => row.key !== key))}
              className={BUTTON}
            >
              Remove
            </button>
          </div>
          <Speakable label="What it does">
            <textarea
              name={`${kind}.description`}
              aria-label="What it does"
              placeholder="What it does"
              defaultValue={description}
              rows={2}
              required
              className={`field-sizing-content ${INPUT}`}
            />
          </Speakable>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          setRows([
            ...rows,
            { key: (rows.at(-1)?.key ?? -1) + 1, name: "", description: "" },
          ])
        }
        className={`self-start ${BUTTON}`}
      >
        Add to {title.toLowerCase()}
      </button>
    </fieldset>
  );
}
