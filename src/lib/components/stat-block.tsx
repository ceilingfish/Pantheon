import {
  ABILITIES,
  abilityModifier,
  challengeDetails,
  type MonsterStats,
} from "@/lib/monsters/stats";

const ABILITY_NAMES = {
  str: "Strength",
  dex: "Dexterity",
  con: "Constitution",
  int: "Intelligence",
  wis: "Wisdom",
  cha: "Charisma",
};

export function StatBlock({ stats }: { stats: MonsterStats }) {
  const { xp, proficiencyBonus } = challengeDetails(stats.challengeRating);
  const details = [
    ["Hit dice", stats.hitDice],
    ["Armor", stats.armorType],
    ["Experience", `${xp} XP`],
    ["Proficiency bonus", proficiencyBonus],
    ["Saving throws", stats.savingThrows],
    ["Skills", stats.skills],
    ["Vulnerable to", stats.damageVulnerabilities],
    ["Resists", stats.damageResistances],
    ["Immune to damage", stats.damageImmunities],
    ["Immune to conditions", stats.conditionImmunities],
    ["Senses", stats.senses],
    ["Languages", stats.languages],
  ].filter(([, value]) => value);

  return (
    <div className="flex flex-col gap-5">
      <p className="italic text-foreground/70">
        {stats.size} {stats.type}, {stats.alignment}
      </p>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Hit points", stats.hitPoints],
          ["Armor class", stats.armorClass],
          ["Challenge", stats.challengeRating],
          ["Speed", stats.speed],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-foreground/5 p-3">
            <dt className="text-sm text-foreground/70">{label}</dt>
            <dd className="text-lg font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <dl className="grid grid-cols-3 gap-3 text-center sm:grid-cols-6">
        {ABILITIES.map((ability) => (
          <div key={ability}>
            <dt className="text-sm text-foreground/70">{ABILITY_NAMES[ability]}</dt>
            <dd>
              <span className="text-lg font-semibold">
                {abilityModifier(stats.abilities[ability])}
              </span>{" "}
              <span className="text-sm text-foreground/70">
                ({stats.abilities[ability]})
              </span>
            </dd>
          </div>
        ))}
      </dl>

      <Features title="Actions" items={stats.actions} />

      <details className="rounded-2xl border border-foreground/20 p-4">
        <summary className="cursor-pointer font-medium">Advanced</summary>
        <div className="mt-4 flex flex-col gap-5">
          <dl className="flex flex-col gap-1">
            {details.map(([label, value]) => (
              <div key={label} className="flex gap-2">
                <dt className="shrink-0 font-medium">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <Features title="Traits" items={stats.traits} />
          <Features title="Bonus actions" items={stats.bonusActions} />
          <Features title="Reactions" items={stats.reactions} />
          <Features title="Legendary actions" items={stats.legendaryActions} />
        </div>
      </details>
    </div>
  );
}

function Features({
  title,
  items,
}: {
  title: string;
  items: MonsterStats["actions"];
}) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-semibold">{title}</h3>
      {items.map((item, index) => (
        <p key={index} className="leading-7">
          <strong>{item.name}.</strong> {item.description}
        </p>
      ))}
    </div>
  );
}
