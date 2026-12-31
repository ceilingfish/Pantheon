"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { Icon } from "@/lib/components/icon";
import { SummoningCircle } from "@/lib/components/magic";
import type { MonsterImage } from "@/lib/monsters/queries";

const ARROW =
  "absolute top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-xl text-white hover:bg-black/80";

export function Slideshow({
  name,
  images,
  defaultImageId,
  retrying,
  onRetry,
  onChooseDefault,
  onDelete,
}: {
  name: string;
  /** Oldest first. */
  images: MonsterImage[];
  /** The picture chosen as the default. Without one, the newest is used. */
  defaultImageId: string | null;
  retrying: boolean;
  onRetry: () => void;
  onChooseDefault: (id: string) => Promise<void>;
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

  const ready = images.filter(({ status }) => status === "ready");
  const defaultId = (ready.find(({ id }) => id === defaultImageId) ?? ready.at(-1))?.id;
  const [choosing, startChoosing] = useTransition();
  const [failedDefaultId, setFailedDefaultId] = useState<string>();

  function chooseDefault(id: string) {
    setFailedDefaultId(undefined);
    startChoosing(async () => {
      try {
        await onChooseDefault(id);
      } catch {
        setFailedDefaultId(id);
      }
    });
  }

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
            {!slide && "Pictures will appear here."}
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
            <Icon name="trash" />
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
      {slide?.status === "ready" &&
        (slide.id === defaultId ? (
          <p className="flex h-10 items-center justify-center text-sm font-medium text-accent">
            ★ Default picture
          </p>
        ) : (
          <button
            type="button"
            onClick={() => chooseDefault(slide.id)}
            disabled={choosing}
            className="h-10 self-center rounded-full border border-foreground/20 px-4 font-medium hover:bg-foreground/5 disabled:opacity-40"
          >
            {choosing ? "Saving…" : "Use as default picture"}
          </button>
        ))}
      {slide && slide.id === failedDefaultId && (
        <p role="alert" className="text-center text-sm text-danger">
          That couldn&apos;t be saved. Please try again.
        </p>
      )}
    </section>
  );
}
