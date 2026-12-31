"use client";

import {
  EditorForm,
  FeatureFields,
  NumberField,
  readFeatures,
  SelectField,
  TextField,
} from "@/lib/components/form-fields";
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

function readStats(form: HTMLFormElement): MonsterStats {
  const data = new FormData(form);
  const text = (name: string) => String(data.get(name)).trim();
  const number = (name: string) => Number(data.get(name));
  const features = (kind: FeatureKind) => readFeatures(data, kind);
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
  return (
    <EditorForm
      noun="stats"
      onSubmit={(form) => onSave(readStats(form))}
      onCancel={onCancel}
    >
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
      <div className="grid grid-cols-3 gap-3">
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
    </EditorForm>
  );
}
