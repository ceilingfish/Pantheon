// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { generateImage, generateObject } from "@/lib/ai/openrouter";
import { db } from "@/lib/db";
import { getCreation, getImageFile, listPromptImageFiles } from "./queries";
import { paintImage, respondToPrompt } from "./respond";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: { transaction: vi.fn(), select: vi.fn(), update: vi.fn() },
}));
vi.mock("./queries", () => ({
  getCreation: vi.fn(),
  getImageFile: vi.fn(),
  listPromptImageFiles: vi.fn(),
}));
vi.mock("@/lib/ai/openrouter", async (original) => ({
  ...(await original<typeof import("@/lib/ai/openrouter")>()),
  generateObject: vi.fn(),
  generateImage: vi.fn(),
}));

const file = (name: string) => ({ mediaType: "image/png", data: Buffer.from(name) });
const url = (name: string) =>
  `data:image/png;base64,${Buffer.from(name).toString("base64")}`;

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getImageFile).mockImplementation(async (id) => file(id));
  vi.mocked(listPromptImageFiles).mockResolvedValue([file("drawing")] as never);
});

const askedWith = async (images: { id: string; status: string }[]) => {
  vi.mocked(getCreation).mockResolvedValue({
    kind: "weapon",
    images: images.map((image) => ({ ...image, description: "A sword" })),
    prompts: [{ id: "p", participant: "user", text: "Fix the hilt", replyTo: null }],
  } as never);
  vi.mocked(generateObject).mockResolvedValue({ summary: "Done" } as never);
  await respondToPrompt("w", "p");
  const { messages } = vi.mocked(generateObject).mock.calls[0][0];
  return (messages.at(-1)!.content as { type: string }[]).slice(1);
};

it("shows the text model the newest finished picture, apart from attached ones", async () => {
  const parts = await askedWith([
    { id: "old", status: "ready" },
    { id: "newest", status: "ready" },
    { id: "unfinished", status: "pending" },
  ]);
  expect(parts).toEqual([
    { type: "text", text: "The current picture of the weapon:" },
    { type: "image_url", image_url: { url: url("newest") } },
    { type: "text", text: "Pictures the child attached:" },
    { type: "image_url", image_url: { url: url("drawing") } },
  ]);
});

it("sends only attached pictures when nothing has been painted", async () => {
  const parts = await askedWith([]);
  expect(parts).toHaveLength(2);
  expect(getImageFile).not.toHaveBeenCalled();
});

it("gives the painter the picture and the request behind an edit", async () => {
  const row = {
    description: "A sword with a gold hilt",
    editOf: "newest",
    promptId: "p",
    kind: "weapon",
    request: "Fix the hilt",
  };
  const query = {
    from: () => query,
    innerJoin: () => query,
    leftJoin: () => query,
    where: async () => [row],
  };
  vi.mocked(db.select).mockReturnValue(query as never);
  vi.mocked(db.update).mockReturnValue({
    set: () => ({ where: async () => {} }),
  } as never);
  vi.mocked(generateImage).mockResolvedValue(file("painted"));

  await paintImage("i");
  const [prompt, references] = vi.mocked(generateImage).mock.calls[0];
  expect(prompt).toContain("<message>Fix the hilt</message>");
  expect(references).toEqual([file("newest"), file("drawing")]);
});
