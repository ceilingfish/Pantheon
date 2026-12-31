"use client";

import { useRouter } from "next/navigation";
import { Chat, type Message } from "@/lib/components/chat";
import { createPath, creationHref, type Kind, KIND_TEXT } from "@/lib/creations/kinds";
import { sendMessage } from "./actions";

export function CreationChat({
  creationId,
  kind,
  initialMessages,
}: {
  creationId: string;
  kind: Kind;
  initialMessages: Message[];
}) {
  const router = useRouter();

  async function send(text: string, promptId?: string, pictures?: File[]) {
    try {
      return await sendMessage(kind, creationId, text, promptId, pictures);
    } finally {
      // The first message stores the creation, so give the page its address.
      if (new URLSearchParams(location.search).has(kind)) router.refresh();
      else if (location.pathname === createPath(kind)) {
        router.replace(creationHref(kind, creationId));
      }
    }
  }

  return (
    <Chat
      sendMessageAction={send}
      initialMessages={initialMessages}
      placeholder={KIND_TEXT[kind].placeholder}
      pictureOnlyText={KIND_TEXT[kind].pictureOnly}
    />
  );
}
