import type { Metadata } from "next";
import { CreationPage } from "../workspace";

export const metadata: Metadata = {
  title: "Create a weapon",
  description: "Describe a weapon, magical or not, and watch it being forged.",
};

export default function CreateWeaponPage({ searchParams }: PageProps<"/create/weapon">) {
  return <CreationPage kind="weapon" searchParams={searchParams} />;
}
