import Image from "next/image";
import Link from "next/link";
import type { listMonsters } from "@/lib/monsters/queries";

export function MonsterList({
  monsters,
}: {
  monsters: Awaited<ReturnType<typeof listMonsters>>;
}) {
  if (monsters.length === 0) {
    return (
      <p className="m-auto text-foreground/60">
        No monsters yet. Create the first one!
      </p>
    );
  }
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {monsters.map(({ id, name, stats, imageId }) => (
        <li key={id}>
          <Link
            href={`/create?monster=${id}`}
            className="flex h-full flex-col overflow-hidden rounded-3xl border border-foreground/15 transition-colors hover:border-foreground/50"
          >
            <div className="relative flex aspect-square items-center justify-center bg-foreground/5 text-foreground/60">
              {imageId ? (
                <Image
                  src={`/monsters/images/${imageId}`}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw"
                  className="object-cover"
                />
              ) : (
                "No picture yet"
              )}
            </div>
            <div className="p-4">
              <h2 className="text-lg font-semibold">{name ?? "Unnamed monster"}</h2>
              {stats && (
                <p className="text-foreground/70">
                  {stats.size} {stats.type} · Challenge {stats.challengeRating}
                </p>
              )}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
