import Image from "next/image";
import Link from "next/link";
import { creationHref, type Kind, KIND_TEXT, summarise } from "@/lib/creations/kinds";
import type { listCreations } from "@/lib/monsters/queries";

export function CreationList({
  kind,
  creations,
}: {
  kind: Kind;
  creations: Awaited<ReturnType<typeof listCreations>>;
}) {
  if (creations.length === 0) {
    return (
      <p className="m-auto text-foreground/60">
        No {KIND_TEXT[kind].plural.toLowerCase()} yet. Create the first one!
      </p>
    );
  }
  return (
    <ul className="grid gap-x-12 gap-y-12 px-3 sm:grid-cols-2 lg:grid-cols-3">
      {creations.map(({ id, name, imageId, ...creation }) => {
        const summary = summarise(creation);
        return (
          <li key={id}>
            <Link
              href={creationHref(kind, id)}
              className="parchment scroll flex h-full flex-col px-5 py-9"
            >
              <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded border-2 border-accent/70 bg-foreground/10 text-foreground/70">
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
              <div className="flex flex-col gap-2 pt-4 text-center">
                <h3 className="text-2xl font-bold wrap-anywhere">{name ?? `Unnamed ${kind}`}</h3>
                {summary && <p className="italic text-foreground/80">{summary}</p>}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
