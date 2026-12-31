import type { Metadata } from "next";
import { CreationPage } from "../workspace";

export const metadata: Metadata = {
  title: "Create a dungeon",
  description: "Describe a dungeon and watch its map being drawn.",
};

export default function CreateDungeonPage({ searchParams }: PageProps<"/create/dungeon">) {
  return <CreationPage kind="dungeon" searchParams={searchParams} />;
}
