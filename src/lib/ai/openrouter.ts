import "server-only";
import { z } from "zod";

const BASE_URL = "https://openrouter.ai/api/v1";

/** An AI failure whose message is fit to show to the user. */
export class AIError extends Error {}

async function post(path: string, body: object, timeoutMs: number) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    throw new AIError("The AI isn't set up yet: OPENROUTER_API_KEY is missing.");
  }
  const response = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    console.error(`OpenRouter ${path} ${response.status}:`, await response.text());
    if (response.status === 401) {
      throw new AIError("OpenRouter didn't accept the API key.");
    }
    if (response.status === 402) {
      throw new AIError("The OpenRouter account doesn't have enough credit.");
    }
    if (response.status === 429) {
      throw new AIError("The AI is busy. Wait a moment.");
    }
    throw new Error(`OpenRouter returned ${response.status}`);
  }
  return response.json();
}

const completionSchema = z.object({
  choices: z
    .array(
      z.object({
        finish_reason: z.string().nullish(),
        message: z.object({ content: z.string().nullish() }),
      }),
    )
    .min(1),
});

/** JSON Schema without the number limits that some providers reject. */
function toProviderSchema(schema: z.ZodType) {
  return z.toJSONSchema(schema, {
    override: ({ jsonSchema }) => {
      delete jsonSchema.minimum;
      delete jsonSchema.maximum;
    },
  });
}

export interface ImageFile {
  mediaType: string;
  data: Buffer;
}

/** How OpenRouter takes a picture, both in chats and as a painting reference. */
export const imagePart = ({ mediaType, data }: ImageFile) => ({
  type: "image_url" as const,
  image_url: { url: `data:${mediaType};base64,${data.toString("base64")}` },
});

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content:
    | string
    | ({ type: "text"; text: string } | ReturnType<typeof imagePart>)[];
}

export async function generateObject<T extends z.ZodType>({
  schema,
  name,
  messages,
}: {
  schema: T;
  name: string;
  messages: ChatMessage[];
}): Promise<z.infer<T>> {
  const result = completionSchema.parse(
    await post(
      "/chat/completions",
      {
        model: process.env.OPENROUTER_TEXT_MODEL || "thinkingmachines/inkling-2-mini",
        messages,
        max_tokens: 16000,
        reasoning: { effort: "low" },
        response_format: {
          type: "json_schema",
          json_schema: { name, strict: true, schema: toProviderSchema(schema) },
        },
        provider: { require_parameters: true },
      },
      120_000,
    ),
  );
  const { finish_reason, message } = result.choices[0];
  if (finish_reason === "content_filter") {
    throw new AIError("The AI didn't want to answer that. Try different words.");
  }
  if (finish_reason !== "stop" || !message.content) {
    throw new Error(`The AI's answer was cut off (${finish_reason})`);
  }
  return schema.parse(JSON.parse(message.content));
}

const imageSchema = z.object({
  data: z
    .array(
      z.object({
        b64_json: z.string().min(1),
        // Not SVG, which could carry scripts.
        media_type: z.enum(["image/png", "image/jpeg", "image/webp"]),
      }),
    )
    .min(1),
});

export async function generateImage(
  prompt: string,
  references: ImageFile[] = [],
  quality: "medium" | "high" = "high",
): Promise<ImageFile> {
  const model =
    process.env.OPENROUTER_IMAGE_MODEL || "openai/gpt-image-2.6-flare";
  const result = imageSchema.parse(
    await post(
      "/images",
      {
        model,
        prompt,
        aspect_ratio: "1:1",
        // Left to itself, OpenAI picks a quality with an unpredictable wait and
        // price. Other providers don't have this setting.
        ...(model.startsWith("openai/") && { quality }),
        ...(references.length > 0 && {
          input_references: references.map(imagePart),
        }),
      },
      180_000,
    ),
  );
  const [image] = result.data;
  return {
    mediaType: image.media_type,
    data: Buffer.from(image.b64_json, "base64"),
  };
}
