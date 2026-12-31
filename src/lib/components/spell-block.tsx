import { describeSpell, type SpellStats } from "@/lib/creations/spell";

/** A spell as it would be printed in a rulebook. */
export function SpellBlock({ stats }: { stats: SpellStats }) {
  const components = [
    stats.verbal && "V",
    stats.somatic && "S",
    stats.material && `M (${stats.material})`,
  ].filter(Boolean);
  const details = [
    ["Casting time", stats.castingTime],
    ["Range", stats.range],
    ["Components", components.join(", ") || "None"],
    [
      "Duration",
      stats.concentration
        ? `Concentration, ${stats.duration.replace(/^Up/, "up")}`
        : stats.duration,
    ],
    ["Classes", stats.classes],
  ].filter(([, value]) => value);

  return (
    <div className="flex flex-col gap-5">
      <p className="text-lg italic text-foreground/80">{describeSpell(stats)}</p>
      <hr className="taper" />
      <dl className="flex flex-col gap-1">
        {details.map(([label, value]) => (
          <div key={label} className="flex gap-2">
            <dt className="shrink-0 font-bold">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <hr className="taper" />
      <p className="whitespace-pre-wrap leading-7">{stats.description}</p>
      {stats.higherLevels && (
        <p className="leading-7">
          <strong className="italic">
            {stats.level === 0 ? "As you level up." : "At higher levels."}
          </strong>{" "}
          {stats.higherLevels}
        </p>
      )}
    </div>
  );
}
