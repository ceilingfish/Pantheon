import { imageResponse } from "@/lib/monsters/image-response";
import { getPromptImageFile } from "@/lib/monsters/queries";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/monsters/prompt-images/[id]">,
) {
  return imageResponse((await params).id, getPromptImageFile);
}
