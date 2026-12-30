// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { generateImage, generateObject } from "./openrouter";

vi.mock("server-only", () => ({}));

const fetchMock = vi.fn<typeof fetch>();
const body = () => JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
const schema = z.object({ level: z.int().min(1).max(30) });
const ask = () => generateObject({ name: "test", schema, messages: [] });
const answer = (content: string, finish_reason = "stop") =>
  fetchMock.mockResolvedValue(
    Response.json({ choices: [{ finish_reason, message: { content } }] }),
  );

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock.mockReset());
  vi.stubEnv("OPENROUTER_API_KEY", "key");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("generateObject", () => {
  it("leaves limits out of the schema it sends but still enforces them", async () => {
    answer('{"level":5}');
    await expect(ask()).resolves.toEqual({ level: 5 });
    expect(body().response_format.json_schema.schema.properties.level).toEqual({
      type: "integer",
    });
    answer('{"level":31}');
    await expect(ask()).rejects.toThrow();
  });

  it("rejects refusals and cut-off answers", async () => {
    answer("", "content_filter");
    await expect(ask()).rejects.toThrow("different words");
    answer('{"level":5}', "length");
    await expect(ask()).rejects.toThrow("cut off");
  });

  it("explains a missing key and an empty account", async () => {
    fetchMock.mockResolvedValue(new Response("", { status: 402 }));
    await expect(ask()).rejects.toThrow("enough credit");
    vi.stubEnv("OPENROUTER_API_KEY", "");
    await expect(ask()).rejects.toThrow("OPENROUTER_API_KEY");
  });
});

describe("generateImage", () => {
  const respond = (media_type: string) =>
    fetchMock.mockResolvedValue(
      Response.json({ data: [{ b64_json: "aGk=", media_type }] }),
    );

  it("sends the picture being edited and decodes the new one", async () => {
    respond("image/png");
    const reference = { mediaType: "image/webp", data: Buffer.from("hi") };
    await expect(generateImage("a slime", [reference])).resolves.toEqual({
      mediaType: "image/png",
      data: Buffer.from("hi"),
    });
    expect(body().input_references[0].image_url.url).toBe(
      "data:image/webp;base64,aGk=",
    );
  });

  it("refuses SVG", async () => {
    respond("image/svg+xml");
    await expect(generateImage("a slime")).rejects.toThrow();
  });
});
