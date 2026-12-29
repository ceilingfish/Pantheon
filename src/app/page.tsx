import Link from "next/link";
import { Suspense } from "react";
import { MonsterList } from "@/lib/components/monster-list";
import { listMonsters } from "@/lib/monsters/queries";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10 font-sans">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">Monsters</h1>
        <Link
          href="/create"
          className="flex h-12 items-center rounded-full bg-foreground px-6 font-medium text-background transition-opacity hover:opacity-85"
        >
          Create new monster
        </Link>
      </header>
      <Suspense fallback={<p className="text-foreground/60">Waking the monsters…</p>}>
        <Monsters />
      </Suspense>
    </main>
  );
}

async function Monsters() {
  return <MonsterList monsters={await listMonsters()} />;
}
