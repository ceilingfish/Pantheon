"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { SummoningCircle } from "@/lib/components/magic";
import type { MonsterImage } from "@/lib/monsters/queries";

const ARROW =
  "absolute top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-xl text-white hover:bg-black/80";

export function Slideshow({
  name,
  images,
  retrying,
  onRetry,
  onDelete,
}: {
  name: string;
  /** Oldest first. */
  images: MonsterImage[];
  retrying: boolean;
  onRetry: () => void;
  onDelete: (id: string) => Promise<void>;
}) {
  const newest = images.at(-1);
  // Older failures aren't worth a slide; only the newest can be tried again.
  const slides = images.filter(
    (image) => image.status !== "failed" || image === newest,
  );

  // A choice only lasts until a newer picture arrives, which then takes over.
  const [choice, setChoice] = useState<{
    id: string;
    index: number;
    newestId: string;
  }>();
  let index = slides.length - 1;
  if (choice && choice.newestId === newest?.id) {
    const chosen = slides.findIndex(({ id }) => id === choice.id);
    // If it was deleted, the picture after it has taken its place.
    index = chosen === -1 ? Math.min(choice.index, index) : chosen;
  }
  const slide = slides.at(index);

  // Tied to one picture, so moving to another or deleting it closes the question.
  const [confirmingId, setConfirmingId] = useState<string>();
  const confirming = slide !== undefined && slide.id === confirmingId;
  const [deleting, startDelete] = useTransition();
  const [deleteFailed, setDeleteFailed] = useState(false);

  function confirmDelete(id: string) {
    setDeleteFailed(false);
    startDelete(async () => {
      try {
        await onDelete(id);
      } catch {
        setDeleteFailed(true);
      }
    });
  }

  function show(target: number) {
    if (newest) {
      setChoice({ id: slides[target].id, index: target, newestId: newest.id });
    }
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label={`Pictures of ${name}`}
      className="flex flex-col gap-3"
    >
      <div className="relative mx-auto aspect-square w-full max-w-lg overflow-hidden rounded-lg gilded bg-background">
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
              <>
                <SummoningCircle className="size-40" />
                <span className="motion-safe:animate-pulse">Painting a picture…</span>
              </>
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
        {slide && slide.status !== "pending" && !confirming && (
          <button
            type="button"
            aria-label="Delete picture"
            title="Delete picture"
            onClick={() => {
              setDeleteFailed(false);
              setConfirmingId(slide.id);
            }}
            className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
          >
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-5"
            >
              <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1L5 6M10 11v6M14 11v6" />
            </svg>
          </button>
        )}
        {confirming && (
          <div
            role="group"
            aria-label="Delete picture"
            className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/75 p-8 text-center text-white"
          >
            <p>Delete this picture? You can&apos;t get it back.</p>
            {deleteFailed && (
              <p role="alert">It couldn&apos;t be deleted. Please try again.</p>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                autoFocus
                onClick={() => setConfirmingId(undefined)}
                disabled={deleting}
                className="h-10 rounded-full border border-white/50 px-4 font-medium hover:bg-white/10 disabled:opacity-40"
              >
                Keep it
              </button>
              <button
                type="button"
                onClick={() => confirmDelete(slide.id)}
                disabled={deleting}
                className="h-10 rounded-full bg-red-700 px-4 font-medium hover:bg-red-600 disabled:opacity-40"
              >
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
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
