import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CreationList } from "./creation-list";

describe("CreationList", () => {
  it("links each monster to its page, named or not", () => {
    render(
      <CreationList
        kind="monster"
        creations={[
          { kind: "monster", id: "a", name: "Gloop", stats: null, imageId: null },
          { kind: "monster", id: "b", name: null, stats: null, imageId: null },
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: /Gloop/ })).toHaveAttribute(
      "href",
      "/create?monster=a",
    );
    expect(screen.getByRole("link", { name: /Unnamed monster/ })).toBeVisible();
  });

  it("links weapons to their own page and sums them up", () => {
    render(
      <CreationList
        kind="weapon"
        creations={[
          {
            kind: "weapon",
            id: "w",
            name: "Icefang",
            imageId: null,
            stats: {
              rarity: "Rare",
              category: "Martial melee",
              type: "longsword",
              damage: "1d8",
              damageType: "slashing",
              properties: "",
              weight: "",
              value: "",
              bonus: 1,
              attunement: "",
              charges: "",
              powers: [],
              curse: "",
            },
          },
        ]}
      />,
    );
    const link = screen.getByRole("link", { name: /Icefang/ });
    expect(link).toHaveAttribute("href", "/create/weapon?weapon=w");
    expect(link).toHaveTextContent("Rare longsword · 1d8 + 1 slashing");
  });

  it("invites the first monster when there are none", () => {
    render(<CreationList kind="monster" creations={[]} />);
    expect(screen.getByText(/No monsters yet/)).toBeVisible();
  });
});
