import type { Metadata } from "next";
import { Alegreya, Cinzel } from "next/font/google";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";
import { getMonster } from "@/lib/monsters/queries";
import { MonsterChat } from "./monster-chat";
import { MonsterSlideshow } from "./monster-slideshow";
import { MonsterStatsPanel } from "./monster-stats-panel";
import "./dungeon.css";

const titleFont = Cinzel({ variable: "--font-title", subsets: ["latin"] });
const storyFont = Alegreya({
  variable: "--font-story",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "Create a monster",
  description: "Describe a monster and watch it come to life.",
};

export default function CreatePage({ searchParams }: PageProps<"/create">) {
  return (
    <main
      className={`dungeon ${titleFont.variable} ${storyFont.variable} mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-6 py-6 lg:h-dvh lg:flex-none`}
    >
      <TornEdge />
      <Link href="/" className="self-start text-foreground/70 hover:underline">
        ← All monsters
      </Link>
      <Suspense
        fallback={<p className="m-auto text-foreground/60">Finding your monster…</p>}
      >
        <Workspace searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** Roughens the edges of the parchment in dungeon.css. */
function TornEdge() {
  return (
    <svg aria-hidden className="absolute size-0">
      <filter id="torn-edge">
        <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" />
        <feDisplacementMap in="SourceGraphic" scale="9" />
      </filter>
    </svg>
  );
}

async function Workspace({
  searchParams,
}: Pick<PageProps<"/create">, "searchParams">) {
  const { monster: requested } = await searchParams;
  const isNew = requested === undefined;
  if (!isNew && !z.uuid().safeParse(requested).success) notFound();

  // A new monster gets its id now but is only stored with its first message.
  // Waiting for the request stops one id being prerendered for everybody.
  await connection();
  const id = isNew ? crypto.randomUUID() : String(requested);
  const monster = isNew ? undefined : await getMonster(id);
  if (!isNew && !monster) notFound();

  const prompts = monster?.prompts ?? [];
  const answered = new Set(prompts.map(({ replyTo }) => replyTo));

  return (
    // The key keeps one monster's conversation from showing on another.
    <div key={id} className="flex min-h-0 flex-1 flex-col gap-4">
      <h1 className="text-4xl font-bold tracking-wide">
        {monster?.name ?? "New monster"}
      </h1>
      <div className="grid min-h-0 flex-1 gap-8 lg:grid-cols-2">
        <section
          aria-label="Chat"
          className="flex h-[70dvh] min-h-0 flex-col gap-4 lg:h-auto"
        >
          <MonsterChat
            monsterId={id}
            initialMessages={prompts.map((prompt) => {
              const unanswered =
                prompt.participant === "user" && !answered.has(prompt.id);
              return {
                id: prompt.id,
                role: prompt.participant === "user" ? "user" : "assistant",
                text: prompt.text,
                pictures: prompt.imageIds.map((imageId) => ({
                  url: `/monsters/prompt-images/${imageId}`,
                })),
                status: unanswered ? "failed" : "sent",
                promptId: prompt.id,
                error: unanswered ? "This didn't get an answer." : undefined,
              };
            })}
          />
        </section>
        <div className="flex min-h-0 flex-col gap-8 lg:overflow-y-auto lg:p-3">
          <MonsterSlideshow
            monsterId={id}
            name={monster?.name ?? "Your monster"}
            images={monster?.images ?? []}
          />
          <section className="parchment flex flex-col gap-2 p-7">
            <h2 className="text-2xl font-bold">Biography</h2>
            <hr className="taper" />
            <p className="whitespace-pre-wrap leading-7">
              {monster?.biography ?? (
                <span className="text-foreground/60">
                  Your monster&apos;s story will appear here.
                </span>
              )}
            </p>
          </section>
          <section className="parchment flex flex-col gap-3 p-7">
            {monster?.stats ? (
              <MonsterStatsPanel monsterId={id} stats={monster.stats} />
            ) : (
              <>
                <h2 className="text-2xl font-bold">Stats</h2>
                <p className="text-foreground/60">
                  Its Dungeons &amp; Dragons stats will appear here.
                </p>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
