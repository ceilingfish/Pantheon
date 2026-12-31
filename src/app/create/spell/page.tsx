import type { Metadata } from "next";
import { CreationPage } from "../workspace";

export const metadata: Metadata = {
  title: "Create a spell",
  description: "Describe a spell and watch it being cast.",
};

export default function CreateSpellPage({ searchParams }: PageProps<"/create/spell">) {
  return <CreationPage kind="spell" searchParams={searchParams} />;
}
