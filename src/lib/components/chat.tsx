"use client";

import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { type SpeechStatus, useSpeechRecognition } from "@/lib/hooks/use-speech-recognition";

const STATUS_TEXT: Record<SpeechStatus, string> = {
  idle: "",
  starting: "Waiting for the microphone…",
  listening: "Listening…",
  stopping: "Finishing…",
};

export interface Message {
  id: string;
  role: "user" | "assistant";
  text: string;
  status: "sending" | "sent" | "failed";
  /** Set once the server has stored the message, so a retry can refer to it. */
  promptId?: string;
  error?: string;
}

export type SendResult =
  | { ok: true; reply: string }
  | { ok: false; error: string; promptId?: string };

export function Chat({
  sendMessageAction,
  initialMessages = [],
  placeholder = "Type or speak a message to get started.",
}: {
  sendMessageAction: (text: string, promptId?: string) => Promise<SendResult>;
  /** Only read on the first render; later messages are added by sending. */
  initialMessages?: Message[];
  placeholder?: string;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const { status, text, error, start, stop, setText, reset } =
    useSpeechRecognition();
  const nextIdRef = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const active = status !== "idle";
  const sending = messages.some((message) => message.status === "sending");
  const canSend = !sending && text.trim() !== "";

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [messages]);

  // Keep the newest words visible while dictating more than fits in the box.
  useEffect(() => {
    if (active && inputRef.current) {
      inputRef.current.scrollTop = inputRef.current.scrollHeight;
    }
  }, [active, text]);

  async function deliver({ id, text, promptId }: Message) {
    const update = (changes: Partial<Message>) =>
      setMessages((current) =>
        current.map((message) =>
          message.id === id ? { ...message, ...changes } : message,
        ),
      );

    update({ status: "sending", error: undefined });
    try {
      const result = await sendMessageAction(text, promptId);
      if (!result.ok) {
        update({
          status: "failed",
          error: result.error,
          promptId: result.promptId ?? promptId,
        });
        return;
      }
      update({ status: "sent" });
      const replyId = `new-${nextIdRef.current++}`;
      setMessages((current) => [
        ...current,
        { id: replyId, role: "assistant", text: result.reply, status: "sent" },
      ]);
    } catch {
      update({ status: "failed" });
    }
  }

  function send() {
    if (!canSend) return;
    const message: Message = {
      id: `new-${nextIdRef.current++}`,
      role: "user",
      text: text.trim(),
      status: "sending",
    };
    setMessages((current) => [...current, message]);
    reset();
    inputRef.current?.focus();
    void deliver(message);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    send();
  }

  function handleKeyDown(event: KeyboardEvent) {
    // While composing (e.g. Japanese input), Enter picks a suggestion.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing)
      return;
    event.preventDefault();
    send();
  }

  return (
    <>
      <div
        ref={logRef}
        role="log"
        aria-label="Conversation"
        tabIndex={0}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto py-2"
      >
        {messages.length === 0 && (
          <p className="m-auto text-center text-foreground/60">{placeholder}</p>
        )}
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex max-w-[80%] flex-col gap-1 ${
              message.role === "user" ? "items-end self-end" : "self-start"
            }`}
          >
            <p
              className={`max-w-full whitespace-pre-wrap rounded-2xl px-4 py-2 leading-7 wrap-anywhere ${
                message.role === "user"
                  ? "bg-foreground text-background"
                  : "bg-foreground/10"
              }`}
            >
              <span className="sr-only">
                {message.role === "user" ? "You: " : "Reply: "}
              </span>
              {message.text}
            </p>
            {message.status === "sending" && (
              <p className="text-sm text-foreground/60">Thinking…</p>
            )}
            {message.status === "failed" && (
              <p className="text-sm text-red-700 dark:text-red-400">
                {message.error ?? "Couldn't send."}{" "}
                <button
                  type="button"
                  onClick={() => deliver(message)}
                  disabled={sending}
                  className="font-medium underline disabled:opacity-40"
                >
                  Try again
                </button>
              </p>
            )}
          </div>
        ))}
      </div>

      {error && (
        <p role="alert" className="text-red-700 dark:text-red-400">
          {error}
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2 rounded-3xl border border-foreground/20 p-3 focus-within:border-foreground/50"
      >
        <textarea
          ref={inputRef}
          aria-label="Message"
          placeholder="Type a message"
          rows={1}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={handleKeyDown}
          // Speech rewrites its latest words as it goes, which would fight typing.
          readOnly={active}
          className="field-sizing-content max-h-48 min-h-10 w-full resize-none bg-transparent px-2 py-1.5 leading-7 outline-none placeholder:text-foreground/60"
        />
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={active ? stop : start}
            disabled={status === "stopping"}
            className="h-10 rounded-full border border-foreground/20 px-4 font-medium transition-colors hover:bg-foreground/5 disabled:opacity-40"
          >
            {active ? "Stop" : "Speak"}
          </button>
          <p role="status" className="flex items-center gap-2 text-foreground/70">
            {status === "listening" && (
              <span
                aria-hidden
                className="size-2.5 rounded-full bg-red-500 motion-safe:animate-pulse"
              />
            )}
            {STATUS_TEXT[status]}
          </p>
          <button
            type="submit"
            disabled={!canSend}
            className="ml-auto h-10 rounded-full bg-foreground px-5 font-medium text-background transition-opacity hover:opacity-85 disabled:opacity-40"
          >
            Send
          </button>
        </div>
      </form>
    </>
  );
}
