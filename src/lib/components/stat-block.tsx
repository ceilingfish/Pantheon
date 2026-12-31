import {
  ABILITIES,
  ABILITY_NAMES,
  abilityModifier,
  challengeDetails,
  type MonsterStats,
} from "@/lib/monsters/stats";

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
      <p className="text-lg italic text-foreground/80">
        {stats.size} {stats.type}, {stats.alignment}
      </p>
      <hr className="taper" />

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ["Hit points", stats.hitPoints, "heart"],
            ["Armor class", stats.armorClass, "shield"],
            ["Challenge", stats.challengeRating, "swords"],
            ["Speed", stats.speed, "wing"],
          ] as const
        ).map(([label, value, emblem]) => (
          <div key={label} className="flex min-w-0 flex-col items-center text-center">
            <dt className="flex flex-col items-center gap-1 text-sm text-foreground/75">
              <Emblem name={emblem} />
              {label}
            </dt>
            <dd className="engraved max-w-full text-xl font-bold wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
      <hr className="taper" />

      <dl className="grid grid-cols-3 gap-x-3 gap-y-5 pb-3 text-center">
        {ABILITIES.map((ability) => (
          <div
            key={ability}
            className="relative rounded-lg border-2 border-accent/70 bg-background/60 px-1 pb-5 pt-2 outline-1 -outline-offset-5 outline-accent/30"
          >
            <dt className="text-sm text-foreground/75">{ABILITY_NAMES[ability]}</dt>
            <dd>
              <span className="engraved text-3xl font-bold">
                {abilityModifier(stats.abilities[ability])}
              </span>
              <span className="absolute -bottom-3 left-1/2 min-w-11 -translate-x-1/2 rounded-full border-2 border-accent/70 bg-background px-2 text-sm font-bold">
                {stats.abilities[ability]}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <hr className="taper" />

      <Features title="Actions" items={stats.actions} />

      <details className="rounded-lg border-2 border-accent/40 bg-background/40 p-4">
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

const EMBLEM_PATHS = {
  heart: "M12 21C5 15.5 2.5 12 2.5 8.3A5 5 0 0 1 12 6.2a5 5 0 0 1 9.5 2.1C21.5 12 19 15.5 12 21Z",
  shield: "M12 2.5 20.5 5v6.5c0 5-3.6 8.3-8.5 10-4.9-1.7-8.5-5-8.5-10V5Z",
  swords: "M3 3h3l12 12-3 3L3 6ZM13 20l7-7M17.5 17.5 21 21M21 3h-3l-4.5 4.5 3 3L21 6ZM10.5 13.5 6 18M4 13l7 7M6.5 17.5 3 21",
  wing: "M3 19c0-9 6-15 18-16-1 4-3 6-6 7 1.5 0 2.5 0 4-.5-1.5 3.5-4 5-7 5 1 .5 2 .5 3 .5-3 3-7 4-12 4Z",
};

function Emblem({ name }: { name: keyof typeof EMBLEM_PATHS }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      strokeWidth={1.5}
      strokeLinejoin="round"
      strokeLinecap="round"
      className="size-11 fill-accent/20 stroke-accent"
    >
      <path d={EMBLEM_PATHS[name]} />
    </svg>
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
      <h3 className="border-b border-accent/60 pb-1 text-lg font-bold">{title}</h3>
      {items.map((item, index) => (
        <p key={index} className="leading-7">
          <strong className="inline-block italic first-letter:uppercase">{item.name}.</strong> {item.description}
        </p>
      ))}
    </div>
  );
}
