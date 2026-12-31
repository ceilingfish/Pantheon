import type { Metadata } from "next";
import { CreationPage } from "./workspace";

export const metadata: Metadata = {
  title: "Create a monster",
  description: "Describe a monster and watch it come to life.",
};

export default function CreateMonsterPage({ searchParams }: PageProps<"/create">) {
  return <CreationPage kind="monster" searchParams={searchParams} />;
}
