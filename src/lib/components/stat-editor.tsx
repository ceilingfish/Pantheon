"use client";

import { type ComponentProps, type FormEvent, type ReactNode, useId, useState } from "react";
import {
  ABILITIES,
  ABILITY_NAMES,
  CHALLENGE_RATINGS,
  type MonsterStats,
  SIZES,
} from "@/lib/monsters/stats";

const TEXT_FIELDS = [
  ["hitDice", "Hit dice"],
  ["armorType", "Armor"],
  ["savingThrows", "Saving throws"],
  ["skills", "Skills"],
  ["damageVulnerabilities", "Vulnerable to"],
  ["damageResistances", "Resists"],
  ["damageImmunities", "Immune to damage"],
  ["conditionImmunities", "Immune to conditions"],
  ["senses", "Senses"],
  ["languages", "Languages"],
] as const;

const ADVANCED_FEATURES = [
  ["traits", "Traits"],
  ["bonusActions", "Bonus actions"],
  ["reactions", "Reactions"],
  ["legendaryActions", "Legendary actions"],
] as const;

type FeatureKind = "actions" | (typeof ADVANCED_FEATURES)[number][0];

const INPUT =
  "w-full rounded-xl border border-foreground/20 bg-background px-3 py-2 outline-none focus:border-foreground/60";
const BUTTON =
  "h-10 rounded-full border border-foreground/20 px-4 font-medium transition-colors hover:bg-foreground/5 disabled:opacity-40";

function readStats(form: HTMLFormElement): MonsterStats {
  const data = new FormData(form);
  const text = (name: string) => String(data.get(name)).trim();
  const number = (name: string) => Number(data.get(name));
  const features = (kind: FeatureKind) => {
    const descriptions = data.getAll(`${kind}.description`);
    return data.getAll(`${kind}.name`).map((name, index) => ({
      name: String(name).trim(),
      description: String(descriptions[index]).trim(),
    }));
  };
  return {
    size: text("size") as MonsterStats["size"],
    type: text("type"),
    alignment: text("alignment"),
    challengeRating: text("challengeRating"),
    armorClass: number("armorClass"),
    armorType: text("armorType"),
    hitPoints: number("hitPoints"),
    hitDice: text("hitDice"),
    speed: text("speed"),
    abilities: {
      str: number("str"),
      dex: number("dex"),
      con: number("con"),
      int: number("int"),
      wis: number("wis"),
      cha: number("cha"),
    },
    savingThrows: text("savingThrows"),
    skills: text("skills"),
    damageVulnerabilities: text("damageVulnerabilities"),
    damageResistances: text("damageResistances"),
    damageImmunities: text("damageImmunities"),
    conditionImmunities: text("conditionImmunities"),
    senses: text("senses"),
    languages: text("languages"),
    traits: features("traits"),
    actions: features("actions"),
    bonusActions: features("bonusActions"),
    reactions: features("reactions"),
    legendaryActions: features("legendaryActions"),
  };
}

/** A form for every stat. The inputs hold the edits until they are saved. */
export function StatEditor({
  stats,
  onSave,
  onCancel,
}: {
  stats: MonsterStats;
  onSave: (stats: MonsterStats) => Promise<void>;
  onCancel: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const edited = readStats(event.currentTarget);
    setSaving(true);
    setFailed(false);
    try {
      await onSave(edited);
    } catch {
      setFailed(true);
    }
    setSaving(false);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <NumberField label="Hit points" name="hitPoints" defaultValue={stats.hitPoints} />
        <NumberField label="Armor class" name="armorClass" defaultValue={stats.armorClass} />
        <SelectField
          label="Challenge"
          name="challengeRating"
          defaultValue={stats.challengeRating}
          options={CHALLENGE_RATINGS}
        />
        <TextField label="Speed" name="speed" defaultValue={stats.speed} />
      </div>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {ABILITIES.map((ability) => (
          <NumberField
            key={ability}
            label={ABILITY_NAMES[ability]}
            name={ability}
            defaultValue={stats.abilities[ability]}
          />
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <SelectField label="Size" name="size" defaultValue={stats.size} options={SIZES} />
        <TextField label="Type" name="type" defaultValue={stats.type} />
        <TextField label="Alignment" name="alignment" defaultValue={stats.alignment} />
      </div>
      <FeatureFields title="Actions" kind="actions" items={stats.actions} />

      <details className="rounded-2xl border border-foreground/20 p-4">
        <summary className="cursor-pointer font-medium">Advanced</summary>
        <div className="mt-4 flex flex-col gap-5">
          <div className="grid gap-3 sm:grid-cols-2">
            {TEXT_FIELDS.map(([name, label]) => (
              <TextField key={name} label={label} name={name} defaultValue={stats[name]} />
            ))}
          </div>
          {ADVANCED_FEATURES.map(([kind, title]) => (
            <FeatureFields key={kind} title={title} kind={kind} items={stats[kind]} />
          ))}
        </div>
      </details>

      {failed && (
        <p role="alert" className="text-red-700 dark:text-red-400">
          Couldn&apos;t save the stats. Check them and try again.
        </p>
      )}
      <div className="sticky bottom-0 flex justify-end gap-3 bg-background py-3">
        <button type="button" onClick={onCancel} disabled={saving} className={BUTTON}>
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="h-10 rounded-full bg-foreground px-5 font-medium text-background transition-opacity hover:opacity-85 disabled:opacity-40"
        >
          {saving ? "Saving…" : "Save stats"}
        </button>
      </div>
    </form>
  );
}

function Field({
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

function TextField({ label, ...props }: FieldProps) {
  return <Field label={label}>{(id) => <input id={id} className={INPUT} {...props} />}</Field>;
}

function NumberField(props: FieldProps) {
  return <TextField type="number" min={1} step={1} required {...props} />;
}

function SelectField({
  label,
  options,
  ...props
}: { label: string; options: readonly string[] } & ComponentProps<"select">) {
  return (
    <Field label={label}>
      {(id) => (
        <select id={id} className={INPUT} {...props}>
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      )}
    </Field>
  );
}

function FeatureFields({
  title,
  kind,
  items,
}: {
  title: string;
  kind: FeatureKind;
  items: MonsterStats["actions"];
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
            <input
              name={`${kind}.name`}
              aria-label="Name"
              placeholder="Name"
              defaultValue={name}
              required
              className={INPUT}
            />
            <button
              type="button"
              onClick={() => setRows(rows.filter((row) => row.key !== key))}
              className={BUTTON}
            >
              Remove
            </button>
          </div>
          <textarea
            name={`${kind}.description`}
            aria-label="What it does"
            placeholder="What it does"
            defaultValue={description}
            rows={2}
            required
            className={`field-sizing-content ${INPUT}`}
          />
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
