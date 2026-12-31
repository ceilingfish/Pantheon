import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MonsterImage } from "@/lib/monsters/queries";
import { Slideshow } from "./slideshow";

const image = (
  id: string,
  status: MonsterImage["status"] = "ready",
): MonsterImage => ({ id, status, description: `picture ${id}` });

const onRetry = vi.fn();
const onDelete = vi.fn<(id: string) => Promise<void>>();
const onChooseDefault = vi.fn<(id: string) => Promise<void>>();
let defaultImageId: string | null = null;
const slideshow = (...images: MonsterImage[]) => (
  <Slideshow
    name="Gloop"
    images={images}
    defaultImageId={defaultImageId}
    onChooseDefault={onChooseDefault}
    retrying={false}
    onRetry={onRetry}
    onDelete={onDelete}
  />
);
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

describe("Slideshow", () => {
  beforeEach(() => {
    onDelete.mockReset().mockResolvedValue();
    onChooseDefault.mockReset().mockResolvedValue();
    defaultImageId = null;
  });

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

  it("makes a picture the default, which is the newest until one is chosen", async () => {
    const { rerender } = render(slideshow(image("a"), image("b")));
    expect(screen.getByText("★ Default picture")).toBeInTheDocument();
    click("Previous picture");
    await act(async () => click("Use as default picture"));
    expect(onChooseDefault).toHaveBeenCalledExactlyOnceWith("a");
    defaultImageId = "a";
    rerender(slideshow(image("a"), image("b")));
    expect(screen.getByText("★ Default picture")).toBeInTheDocument();
    click("Next picture");
    expect(screen.getByRole("button", { name: "Use as default picture" })).toBeEnabled();
  });

  it("offers a retry for the newest failure and hides older ones", () => {
    render(slideshow(image("a", "failed"), image("b"), image("c", "failed")));
    expect(screen.getByText("Picture 2 of 2")).toBeInTheDocument();
    click("Paint it again");
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("deletes a picture once confirmed and shows the one after it", async () => {
    const { rerender } = render(slideshow(image("a"), image("b"), image("c")));
    click("Previous picture");
    click("Delete picture");
    click("Keep it");
    expect(onDelete).not.toHaveBeenCalled();
    click("Previous picture");
    click("Delete picture");
    await act(async () => click("Delete"));
    expect(onDelete).toHaveBeenCalledExactlyOnceWith("a");
    rerender(slideshow(image("b"), image("c")));
    expect(screen.getByAltText("picture b")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  });

  it("says when a picture couldn't be deleted", async () => {
    onDelete.mockRejectedValueOnce(new Error("offline"));
    render(slideshow(image("a")));
    click("Delete picture");
    await act(async () => click("Delete"));
    expect(screen.getByRole("alert")).toHaveTextContent("couldn't be deleted");
    expect(screen.getByAltText("picture a")).toBeInTheDocument();
  });

  it("can't delete a picture that is still being painted", () => {
    render(slideshow(image("a", "pending")));
    expect(screen.queryByRole("button", { name: "Delete picture" })).toBeNull();
  });
});
