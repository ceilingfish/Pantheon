import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MonsterList } from "./monster-list";

describe("MonsterList", () => {
  it("links each monster to its page, named or not", () => {
    render(
      <MonsterList
        monsters={[
          { id: "a", name: "Gloop", stats: null, imageId: null },
          { id: "b", name: null, stats: null, imageId: null },
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: /Gloop/ })).toHaveAttribute(
      "href",
      "/create?monster=a",
    );
    expect(screen.getByRole("link", { name: /Unnamed monster/ })).toBeVisible();
  });

  it("invites the first monster when there are none", () => {
    render(<MonsterList monsters={[]} />);
    expect(screen.getByText(/No monsters yet/)).toBeVisible();
  });
});
