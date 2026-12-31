import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/login/actions";
import { CreationList } from "@/lib/components/creation-list";
import { Dungeon } from "@/lib/components/dungeon";
import { createPath, type Kind, KIND_TEXT, KINDS } from "@/lib/creations/kinds";
import { listCreations } from "@/lib/monsters/queries";

export default function Home() {
  return (
    <Dungeon className="max-w-6xl gap-10 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-bold tracking-wide">Pantheon</h1>
        <div className="flex flex-wrap items-center gap-3">
          <nav aria-label="Create" className="flex flex-wrap gap-3">
            {KINDS.map((kind) => (
              <Link
                key={kind}
                href={createPath(kind)}
                className="flex h-12 items-center spell rounded-full px-6 font-bold transition hover:brightness-125"
              >
                New {kind}
              </Link>
            ))}
          </nav>
          <form action={logout}>
            <button
              type="submit"
              className="h-12 rounded-full border border-foreground/20 px-6 font-medium transition-colors hover:bg-foreground/5"
            >
              Log out
            </button>
          </form>
        </div>
      </header>
      {KINDS.map((kind) => (
        <section key={kind} className="flex flex-col gap-6">
          <h2 className="text-3xl font-bold tracking-wide text-accent">
            {KIND_TEXT[kind].plural}
          </h2>
          <Suspense
            fallback={
              <p className="text-foreground/60">
                Waking the {KIND_TEXT[kind].plural.toLowerCase()}…
              </p>
            }
          >
            <Creations kind={kind} />
          </Suspense>
        </section>
      ))}
    </Dungeon>
  );
}

async function Creations({ kind }: { kind: Kind }) {
  return <CreationList kind={kind} creations={await listCreations(kind)} />;
}
