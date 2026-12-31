"use client";

import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { Slideshow } from "@/lib/components/slideshow";
import type { MonsterImage } from "@/lib/monsters/queries";
import { deletePicture, repaint, setDefaultPicture } from "./actions";

const POLL_MS = 3000;

export function CreationSlideshow({
  creationId,
  name,
  images,
  defaultImageId,
}: {
  creationId: string;
  name: string;
  images: MonsterImage[];
  /** The picture chosen as the default, if one has been. */
  defaultImageId: string | null;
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
      defaultImageId={defaultImageId}
      retrying={repainting}
      onRetry={() =>
        startRepaint(async () => {
          await repaint(creationId);
          router.refresh();
        })
      }
      onChooseDefault={(imageId) => setDefaultPicture(creationId, imageId)}
      onDelete={(imageId) => deletePicture(creationId, imageId)}
    />
  );
}
