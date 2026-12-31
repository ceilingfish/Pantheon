import { imageResponse } from "@/lib/monsters/image-response";
import { getImageFile } from "@/lib/monsters/queries";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/monsters/images/[id]">,
) {
  return imageResponse((await params).id, getImageFile);
}
