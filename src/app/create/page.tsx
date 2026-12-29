import type { Metadata } from "next";
import { Chat } from "@/lib/components/chat";
import { sendMessage } from "./actions";

export const metadata: Metadata = {
  title: "Create",
  description: "Type or speak a message.",
};

export default function CreatePage() {
  return (
    <main className="mx-auto flex h-dvh w-full max-w-3xl flex-col gap-4 px-6 py-6 font-sans">
      <h1 className="text-2xl font-semibold tracking-tight">Create</h1>
      <Chat sendMessageAction={sendMessage} />
    </main>
  );
}
