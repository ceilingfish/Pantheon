"use client";

import {
  EditorForm,
  FeatureFields,
  NumberField,
  readFeatures,
  SelectField,
  TextField,
} from "@/lib/components/form-fields";
import { RARITIES, WEAPON_CATEGORIES, type WeaponStats } from "@/lib/creations/weapon";

function readStats(form: HTMLFormElement): WeaponStats {
  const data = new FormData(form);
  const text = (name: string) => String(data.get(name)).trim();
  return {
    rarity: text("rarity") as WeaponStats["rarity"],
    category: text("category") as WeaponStats["category"],
    type: text("type"),
    damage: text("damage"),
    damageType: text("damageType"),
    properties: text("properties"),
    weight: text("weight"),
    value: text("value"),
    bonus: Number(data.get("bonus")),
    attunement: text("attunement"),
    charges: text("charges"),
    powers: readFeatures(data, "powers"),
    curse: text("curse"),
  };
}

/** A form for every stat. The inputs hold the edits until they are saved. */
export function WeaponEditor({
  stats,
  onSave,
  onCancel,
}: {
  stats: WeaponStats;
  onSave: (stats: WeaponStats) => Promise<void>;
  onCancel: () => void;
}) {
  const field = (name: Exclude<keyof WeaponStats, "powers">) => ({
    name,
    defaultValue: stats[name],
  });
  return (
    <EditorForm
      noun="stats"
      onSubmit={(form) => onSave(readStats(form))}
      onCancel={onCancel}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <SelectField label="Rarity" options={RARITIES} {...field("rarity")} />
        <TextField label="Weapon type" required {...field("type")} />
        <SelectField label="Category" options={WEAPON_CATEGORIES} {...field("category")} />
        <TextField label="Damage" required {...field("damage")} />
        <TextField label="Damage type" {...field("damageType")} />
        <NumberField label="Magic bonus" {...field("bonus")} min={0} />
        <TextField label="Weight" {...field("weight")} />
        <TextField label="Value" {...field("value")} />
        <TextField label="Charges" {...field("charges")} />
      </div>
      <TextField label="Properties" {...field("properties")} />
      <TextField label="Attunement" {...field("attunement")} />
      <FeatureFields title="Powers" kind="powers" items={stats.powers} />
      <TextField label="Curse" {...field("curse")} />
    </EditorForm>
  );
}
