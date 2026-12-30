"use client";

import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { Slideshow } from "@/lib/components/slideshow";
import type { MonsterImage } from "@/lib/monsters/queries";
import { deletePicture, repaint } from "./actions";

const POLL_MS = 3000;

export function MonsterSlideshow({
  monsterId,
  name,
  images,
}: {
  monsterId: string;
  name: string;
  images: MonsterImage[];
}) {
  const router = useRouter();
  const [repainting, startRepaint] = useTransition();
  const painting = images.some(({ status }) => status === "pending");

  // Painting finishes on the server after the reply, so check until it's done.
  useEffect(() => {
    if (!painting) return;
    const timer = setInterval(() => router.refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [painting, router]);

  return (
    <Slideshow
      name={name}
      images={images}
      retrying={repainting}
      onRetry={() =>
        startRepaint(async () => {
          await repaint(monsterId);
          router.refresh();
        })
      }
      onDelete={(imageId) => deletePicture(monsterId, imageId)}
    />
  );
}
