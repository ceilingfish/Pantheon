"use client";

import {
  EditorForm,
  SelectField,
  TextAreaField,
  TextField,
} from "@/lib/components/form-fields";
import {
  levelName,
  MAX_SPELL_LEVEL,
  SCHOOLS,
  type SpellStats,
} from "@/lib/creations/spell";

const LEVELS = Array.from({ length: MAX_SPELL_LEVEL + 1 }, (_, level) => ({
  value: level,
  label: levelName(level),
}));

const CHECKBOXES = [
  ["verbal", "Verbal (V)"],
  ["somatic", "Somatic (S)"],
  ["concentration", "Concentration"],
  ["ritual", "Ritual"],
] as const;

function readStats(form: HTMLFormElement): SpellStats {
  const data = new FormData(form);
  const text = (name: string) => String(data.get(name)).trim();
  return {
    level: Number(data.get("level")),
    school: text("school") as SpellStats["school"],
    castingTime: text("castingTime"),
    ritual: data.has("ritual"),
    range: text("range"),
    verbal: data.has("verbal"),
    somatic: data.has("somatic"),
    material: text("material"),
    concentration: data.has("concentration"),
    duration: text("duration"),
    classes: text("classes"),
    description: text("description"),
    higherLevels: text("higherLevels"),
  };
}

/** A form for every part of a spell. The inputs hold the edits until saved. */
export function SpellEditor({
  stats,
  onSave,
  onCancel,
}: {
  stats: SpellStats;
  onSave: (stats: SpellStats) => Promise<void>;
  onCancel: () => void;
}) {
  const field = (name: Exclude<keyof SpellStats, (typeof CHECKBOXES)[number][0]>) => ({
    name,
    defaultValue: stats[name],
  });
  return (
    <EditorForm
      noun="spell"
      onSubmit={(form) => onSave(readStats(form))}
      onCancel={onCancel}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField label="Level" options={LEVELS} {...field("level")} />
        <SelectField label="School" options={SCHOOLS} {...field("school")} />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <TextField label="Casting time" required {...field("castingTime")} />
        <TextField label="Range" required {...field("range")} />
        <TextField label="Duration" required {...field("duration")} />
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {CHECKBOXES.map(([name, label]) => (
          <label key={name} className="flex items-center gap-1.5">
            <input type="checkbox" name={name} defaultChecked={stats[name]} />
            {label}
          </label>
        ))}
      </div>
      <TextField label="Materials" {...field("material")} />
      <TextField label="Classes" {...field("classes")} />
      <TextAreaField
        label="What it does"
        rows={5}
        required
        className="leading-7"
        {...field("description")}
      />
      <TextAreaField
        label="At higher levels"
        rows={2}
        className="leading-7"
        {...field("higherLevels")}
      />
    </EditorForm>
  );
}
