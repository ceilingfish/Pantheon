import { type WeaponStats, weaponDamage } from "@/lib/creations/weapon";

export function WeaponBlock({ stats }: { stats: WeaponStats }) {
  const main = [
    ["Damage", weaponDamage(stats)],
    ["Damage type", stats.damageType],
    ...(stats.bonus > 0 ? [["To hit", `+${stats.bonus}`]] : []),
    ["Weight", stats.weight],
    ["Value", stats.value],
  ].filter(([, value]) => value);
  const details = [
    ["Properties", stats.properties],
    ["Attunement", stats.attunement],
    ["Charges", stats.charges],
  ].filter(([, value]) => value);

  return (
    <div className="flex flex-col gap-5">
      <p className="text-lg italic text-foreground/80">
        {stats.rarity} {stats.type} ({stats.category.toLowerCase()})
      </p>
      <hr className="taper" />
      <dl className="grid grid-cols-2 gap-x-3 gap-y-5 text-center sm:grid-cols-3">
        {main.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-foreground/75">{label}</dt>
            <dd className="engraved text-xl font-bold wrap-anywhere first-letter:uppercase">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {details.length > 0 && (
        <>
          <hr className="taper" />
          <dl className="flex flex-col gap-1">
            {details.map(([label, value]) => (
              <div key={label} className="flex gap-2">
                <dt className="shrink-0 font-bold">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {stats.powers.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="border-b border-accent/60 pb-1 text-lg font-bold">Powers</h3>
          {stats.powers.map(({ name, description }, index) => (
            <p key={index} className="leading-7">
              <strong className="italic">{name}.</strong> {description}
            </p>
          ))}
        </div>
      )}
      {stats.curse && (
        <div className="flex flex-col gap-2">
          <h3 className="border-b border-accent/60 pb-1 text-lg font-bold">Curse</h3>
          <p className="leading-7">{stats.curse}</p>
        </div>
      )}
    </div>
  );
}
