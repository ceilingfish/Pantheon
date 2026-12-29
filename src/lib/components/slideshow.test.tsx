import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { MonsterImage } from "@/lib/monsters/queries";
import { Slideshow } from "./slideshow";

const image = (
  id: string,
  status: MonsterImage["status"] = "ready",
): MonsterImage => ({ id, status, description: `picture ${id}` });

const onRetry = vi.fn();
const slideshow = (...images: MonsterImage[]) => (
  <Slideshow name="Gloop" images={images} retrying={false} onRetry={onRetry} />
);
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

describe("Slideshow", () => {
  it("starts on the newest picture and steps back and forth", () => {
    render(slideshow(image("a"), image("b")));
    expect(screen.getByAltText("picture b")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next picture" })).toBeNull();
    click("Previous picture");
    expect(screen.getByAltText("picture a")).toBeInTheDocument();
    click("Next picture");
    expect(screen.getByAltText("picture b")).toBeInTheDocument();
  });

  it("jumps to a new picture while an older one is showing", () => {
    const { rerender } = render(slideshow(image("a"), image("b")));
    click("Previous picture");
    rerender(slideshow(image("a"), image("b"), image("c", "pending")));
    expect(screen.getByRole("status")).toHaveTextContent("Painting");
    rerender(slideshow(image("a"), image("b"), image("c")));
    expect(screen.getByAltText("picture c")).toBeInTheDocument();
  });

  it("offers a retry for the newest failure and hides older ones", () => {
    render(slideshow(image("a", "failed"), image("b"), image("c", "failed")));
    expect(screen.getByText("Picture 2 of 2")).toBeInTheDocument();
    click("Paint it again");
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
