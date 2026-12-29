import type { Metadata } from "next";
import { Transcriber } from "@/lib/components/transcriber";

export const metadata: Metadata = {
  title: "Transcribe",
  description: "Speak and see your words transcribed live.",
};

export default function TranscribePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-16 font-sans">
      <h1 className="text-3xl font-semibold tracking-tight">Transcribe</h1>
      <Transcriber />
    </main>
  );
}
