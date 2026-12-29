"use client";

import Image from "next/image";
import { useState } from "react";
import type { MonsterImage } from "@/lib/monsters/queries";

const ARROW =
  "absolute top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-xl text-white hover:bg-black/80";

export function Slideshow({
  name,
  images,
  retrying,
  onRetry,
}: {
  name: string;
  /** Oldest first. */
  images: MonsterImage[];
  retrying: boolean;
  onRetry: () => void;
}) {
  const newest = images.at(-1);
  // Older failures aren't worth a slide; only the newest can be tried again.
  const slides = images.filter(
    (image) => image.status !== "failed" || image === newest,
  );

  // A choice only lasts until a newer picture arrives, which then takes over.
  const [choice, setChoice] = useState<{ id: string; newestId: string }>();
  const chosen =
    choice?.newestId === newest?.id
      ? slides.findIndex(({ id }) => id === choice?.id)
      : -1;
  const index = chosen === -1 ? slides.length - 1 : chosen;
  const slide = slides.at(index);

  function show(target: number) {
    if (newest) setChoice({ id: slides[target].id, newestId: newest.id });
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label={`Pictures of ${name}`}
      className="flex flex-col gap-3"
    >
      <div className="relative mx-auto aspect-square w-full max-w-lg overflow-hidden rounded-3xl bg-foreground/5">
        {slide?.status === "ready" ? (
          <Image
            key={slide.id}
            src={`/monsters/images/${slide.id}`}
            alt={slide.description}
            fill
            sizes="(min-width: 560px) 512px, 100vw"
            className="object-cover"
          />
        ) : (
          <div
            role="status"
            className="flex h-full flex-col items-center justify-center gap-3 p-16 text-center text-foreground/70"
          >
            {!slide && "Pictures of your monster will appear here."}
            {slide?.status === "pending" && (
              <span className="motion-safe:animate-pulse">Painting a picture…</span>
            )}
            {slide?.status === "failed" && (
              <>
                This picture didn&apos;t work out.
                <button
                  type="button"
                  onClick={onRetry}
                  disabled={retrying}
                  className="h-10 rounded-full border border-foreground/20 px-4 font-medium hover:bg-foreground/5 disabled:opacity-40"
                >
                  Paint it again
                </button>
              </>
            )}
          </div>
        )}
        {index > 0 && (
          <button
            type="button"
            aria-label="Previous picture"
            onClick={() => show(index - 1)}
            className={`${ARROW} left-3`}
          >
            ←
          </button>
        )}
        {index < slides.length - 1 && (
          <button
            type="button"
            aria-label="Next picture"
            onClick={() => show(index + 1)}
            className={`${ARROW} right-3`}
          >
            →
          </button>
        )}
      </div>
      {slides.length > 1 && (
        <p className="text-center text-sm text-foreground/60">
          Picture {index + 1} of {slides.length}
        </p>
      )}
    </section>
  );
}
