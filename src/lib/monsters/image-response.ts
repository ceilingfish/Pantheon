import "server-only";
import { z } from "zod";
import type { ImageFile } from "@/lib/ai/openrouter";

/** Serves a stored picture by the id in its address. */
export async function imageResponse(
  id: string,
  load: (id: string) => Promise<ImageFile | undefined>,
) {
  const image = z.uuid().safeParse(id).success ? await load(id) : undefined;
  if (!image) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(image.data), {
    headers: {
      "Content-Type": image.mediaType,
      // A stored picture never changes; edits are stored as new ones.
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
