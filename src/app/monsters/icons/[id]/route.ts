import { imageResponse } from "@/lib/monsters/image-response";
import { getIconFile } from "@/lib/monsters/queries";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/monsters/icons/[id]">,
) {
  return imageResponse((await params).id, getIconFile);
}
