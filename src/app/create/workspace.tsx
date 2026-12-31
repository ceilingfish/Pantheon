import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";
import { Dungeon } from "@/lib/components/dungeon";
import type { Kind } from "@/lib/creations/kinds";
import { getCreation, getPantheon } from "@/lib/monsters/queries";
import { CreationChat } from "./creation-chat";
import { CreationName, CreationStory } from "./creation-details";
import { CreationSlideshow } from "./creation-slideshow";
import { StatsPanel } from "./stats-panel";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** The page for making one kind of creation, or changing one that exists. */
export function CreationPage({
  kind,
  searchParams,
}: {
  kind: Kind;
  searchParams: SearchParams;
}) {
  return (
    <Dungeon className="max-w-7xl gap-4 py-6 lg:h-dvh lg:flex-none">
      <Link href="/" className="self-start text-foreground/70 hover:underline">
        ← All creations
      </Link>
      <Suspense
        fallback={<p className="m-auto text-foreground/60">Finding your {kind}…</p>}
      >
        <Workspace kind={kind} searchParams={searchParams} />
      </Suspense>
    </Dungeon>
  );
}

async function Workspace({
  kind,
  searchParams,
}: {
  kind: Kind;
  searchParams: SearchParams;
}) {
  const { [kind]: requested } = await searchParams;
  const isNew = requested === undefined;
  if (!isNew && !z.uuid().safeParse(requested).success) notFound();

  // A new creation gets its id now but is only stored with its first message.
  // Waiting for the request stops one id being prerendered for everybody.
  await connection();
  const id = isNew ? crypto.randomUUID() : String(requested);
  const [creation, pantheon] = await Promise.all([
    isNew ? undefined : getCreation(id),
    kind === "dungeon" ? getPantheon() : undefined,
  ]);
  if (!isNew && creation?.kind !== kind) notFound();

  const prompts = creation?.prompts ?? [];
  const answered = new Set(prompts.map(({ replyTo }) => replyTo));
  const name = creation?.name ?? `Your ${kind}`;
  const stats = (
    <section className="parchment flex flex-col gap-3 p-7">
      <StatsPanel
        creationId={id}
        creation={creation ?? { kind, stats: null }}
        pantheon={pantheon}
      />
    </section>
  );

  return (
    // The key keeps one creation's conversation from showing on another.
    <div key={id} className="flex min-h-0 flex-1 flex-col gap-4">
      <CreationName
        creationId={id}
        kind={kind}
        name={creation?.name ?? null}
        editable={creation !== undefined}
      />
      <div className="grid min-h-0 flex-1 gap-8 lg:grid-cols-2">
        <section
          aria-label="Chat"
          className="flex h-[70dvh] min-h-0 flex-col gap-4 lg:h-auto"
        >
          <CreationChat
            creationId={id}
            kind={kind}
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
          {/* The map is the point of a dungeon, so it comes first. */}
          {kind === "dungeon" && stats}
          <CreationSlideshow
            creationId={id}
            name={name}
            images={creation?.images ?? []}
            defaultImageId={creation?.defaultImageId ?? null}
          />
          <section className="parchment flex flex-col gap-2 p-7">
            <CreationStory
              creationId={id}
              kind={kind}
              story={creation?.biography ?? null}
              editable={creation !== undefined}
            />
          </section>
          {kind !== "dungeon" && stats}
        </div>
      </div>
    </div>
  );
}
