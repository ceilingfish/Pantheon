"use client";

import { useRouter } from "next/navigation";
import { Chat, type Message } from "@/lib/components/chat";
import { sendMessage } from "./actions";

export function MonsterChat({
  monsterId,
  initialMessages,
}: {
  monsterId: string;
  initialMessages: Message[];
}) {
  const router = useRouter();

  async function send(text: string, promptId?: string) {
    try {
      return await sendMessage(monsterId, text, promptId);
    } finally {
      // The first message creates the monster, so give the page its address.
      if (new URLSearchParams(location.search).has("monster")) router.refresh();
      else if (location.pathname === "/create") {
        router.replace(`/create?monster=${monsterId}`);
      }
    }
  }

  return (
    <Chat
      sendMessageAction={send}
      initialMessages={initialMessages}
      placeholder="What does your monster look like? Type or press Speak to tell me about it."
    />
  );
}
