import { z } from "zod";
import { getImageFile } from "@/lib/monsters/queries";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/monsters/images/[id]">,
) {
  const { id } = await params;
  const image = z.uuid().safeParse(id).success
    ? await getImageFile(id)
    : undefined;
  if (!image) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(image.data), {
    headers: {
      "Content-Type": image.mediaType,
      // A finished picture never changes; edits are stored as new ones.
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
