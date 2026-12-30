"use client";

import {
  type ChangeEvent,
  type FormEvent,
  Fragment,
  type KeyboardEvent,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { Sparks, SummoningCircle } from "@/lib/components/magic";
import { type SpeechStatus, useSpeechRecognition } from "@/lib/hooks/use-speech-recognition";
import { MAX_PICTURES, shrinkPicture } from "@/lib/pictures";

const PICTURE_ONLY_TEXT = "Make my monster look like this!";

const STATUS_TEXT: Record<SpeechStatus, string> = {
  idle: "",
  starting: "Waiting for the microphone…",
  listening: "Listening…",
  stopping: "Finishing…",
};

const ICON_PATHS = {
  microphone:
    "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11v1a7 7 0 0 0 14 0v-1M12 19v3",
  stop: "M7 7h10v10H7z",
  paperclip:
    "m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48",
  arrowUp: "M12 19V5M5 12l7-7 7 7",
};

function Icon({ name }: { name: keyof typeof ICON_PATHS }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill={name === "stop" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

export interface Picture {
  url: string;
  /** Only set for pictures added in this visit. */
  file?: File;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  text: string;
  status: "sending" | "sent" | "failed";
  pictures?: Picture[];
  /** Set once the server has stored the message, so a retry can refer to it. */
  promptId?: string;
  error?: string;
  /** Set for messages from this visit, which arrive with a flourish. */
  isNew?: boolean;
}

export type SendResult =
  | { ok: true; reply: string }
  | { ok: false; error: string; promptId?: string };

export function Chat({
  sendMessageAction,
  initialMessages = [],
  placeholder = "Type or speak a message to get started.",
}: {
  sendMessageAction: (
    text: string,
    promptId?: string,
    pictures?: File[],
  ) => Promise<SendResult>;
  /** Only read on the first render; later messages are added by sending. */
  initialMessages?: Message[];
  placeholder?: string;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const { status, text, error, start, stop, setText, reset } =
    useSpeechRecognition();
  const [pictures, setPictures] = useState<Picture[]>([]);
  const [pictureError, setPictureError] = useState<string>();
  const [addingPictures, setAddingPictures] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const nextIdRef = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const active = status !== "idle";
  const sending = messages.some((message) => message.status === "sending");
  const casts = messages.filter(({ isNew, role }) => isNew && role === "user").length;
  const canSend =
    !sending && !addingPictures && (text.trim() !== "" || pictures.length > 0);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [messages]);

  // Keep the newest words visible while dictating more than fits in the box.
  useEffect(() => {
    if (active && inputRef.current) {
      inputRef.current.scrollTop = inputRef.current.scrollHeight;
    }
  }, [active, text]);

  async function deliver({ id, text, promptId, pictures }: Message) {
    const update = (changes: Partial<Message>) =>
      setMessages((current) =>
        current.map((message) =>
          message.id === id ? { ...message, ...changes } : message,
        ),
      );

    update({ status: "sending", error: undefined });
    try {
      const result = await sendMessageAction(
        text,
        promptId,
        // The server keeps the pictures of a message that it has stored.
        promptId ? [] : pictures?.flatMap(({ file }) => file ?? []),
      );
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
        { id: replyId, role: "assistant", text: result.reply, status: "sent", isNew: true },
      ]);
    } catch {
      update({ status: "failed" });
    }
  }

  async function addPictures(files: File[]) {
    const room = MAX_PICTURES - pictures.length;
    setPictureError(
      files.length > room
        ? `You can add ${MAX_PICTURES} pictures to a message.`
        : undefined,
    );
    setAddingPictures(true);
    const results = await Promise.allSettled(files.slice(0, room).map(shrinkPicture));
    setAddingPictures(false);
    const added = results.flatMap((result) =>
      result.status === "fulfilled"
        ? { file: result.value, url: URL.createObjectURL(result.value) }
        : [],
    );
    setPictures((current) => [...current, ...added]);
    if (added.length < results.length) {
      setPictureError("That picture couldn't be opened. Try a JPEG or PNG.");
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    // Otherwise choosing the same file again wouldn't count as a change.
    event.target.value = "";
    void addPictures(files);
  }

  const handleDrop = useEffectEvent((files: File[]) => {
    if (files.length > 0 && !addingPictures) void addPictures(files);
  });

  // Pictures can be dropped anywhere on the page. A near miss would otherwise
  // make the browser open the picture and lose the message.
  useEffect(() => {
    const hasFiles = (event: DragEvent) =>
      event.dataTransfer?.types.includes("Files") ?? false;
    const onDragOver = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setDragging(true);
    };
    const onDragLeave = (event: DragEvent) => {
      // There's only no related target when the drag leaves the window.
      if (!event.relatedTarget) setDragging(false);
    };
    const onDrop = (event: DragEvent) => {
      setDragging(false);
      if (!hasFiles(event)) return;
      event.preventDefault();
      handleDrop([...(event.dataTransfer?.files ?? [])]);
    };
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, []);

  function removePicture({ url }: Picture) {
    URL.revokeObjectURL(url);
    setPictures((current) => current.filter((picture) => picture.url !== url));
    setPictureError(undefined);
  }

  function send() {
    if (!canSend) return;
    const message: Message = {
      id: `new-${nextIdRef.current++}`,
      role: "user",
      text: text.trim() || PICTURE_ONLY_TEXT,
      pictures,
      status: "sending",
      isNew: true,
    };
    setMessages((current) => [...current, message]);
    reset();
    setPictures([]);
    setPictureError(undefined);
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
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-x-hidden overflow-y-auto px-2 py-3"
      >
        {messages.length === 0 && (
          <p className="m-auto text-center text-foreground/60">{placeholder}</p>
        )}
        {messages.map((message) => (
          <Fragment key={message.id}>
            <div
              className={`relative flex max-w-[80%] flex-col gap-1 ${
                message.role === "user" ? "items-end self-end" : "self-start"
              }`}
            >
              {message.pictures?.map(({ url }) => (
                // Local previews and small files, so there's nothing to optimise.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={url}
                  src={url}
                  alt="Picture you added"
                  className="max-h-48 max-w-full rounded-lg"
                />
              ))}
              <p
                className={`max-w-full whitespace-pre-wrap leading-7 wrap-anywhere ${
                  message.role === "user"
                    ? `spell rounded-2xl px-4 py-2 ${message.isNew ? "spell-cast" : ""} ${
                          message.status === "sending" ? "spell-pending" : ""
                        }`
                    : `parchment px-5 py-3 ${message.isNew ? "scroll-reveal" : ""}`
                }`}
              >
                <span className="sr-only">
                  {message.role === "user" ? "You: " : "Reply: "}
                </span>
                {message.text}
              </p>
              {message.status === "failed" && (
                <p className="text-sm text-danger">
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
              {message.isNew && message.role === "assistant" && (
                <Sparks color="var(--accent)" />
              )}
            </div>
            {message.status === "sending" && (
              <p className="flex items-center gap-3 self-start text-foreground/70">
                <SummoningCircle />
                Thinking…
              </p>
            )}
          </Fragment>
        ))}
      </div>

      {(error || pictureError) && (
        <p role="alert" className="text-danger">
          {error ?? pictureError}
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className="relative flex flex-col gap-2 rounded-3xl border border-accent/50 bg-background/80 p-3 focus-within:border-accent"
      >
        {dragging && (
          <div className="pointer-events-none absolute -inset-px z-10 flex items-center justify-center rounded-3xl border-2 border-dashed border-foreground/50 bg-background/95 font-medium">
            Drop pictures to add them
          </div>
        )}
        {pictures.length > 0 && (
          <ul className="flex flex-wrap gap-2 px-2 pt-1">
            {pictures.map((picture, index) => (
              <li key={picture.url} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={picture.url}
                  alt={`Picture ${index + 1} to send`}
                  className="size-20 rounded-xl object-cover"
                />
                <button
                  type="button"
                  aria-label={`Remove picture ${index + 1}`}
                  onClick={() => removePicture(picture)}
                  className="absolute -right-2 -top-2 flex size-7 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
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
            aria-label={active ? "Stop" : "Speak"}
            title={active ? "Stop" : "Speak"}
            className="flex size-10 shrink-0 items-center justify-center rounded-full border border-foreground/20 transition-colors hover:bg-foreground/5 disabled:opacity-40"
          >
            <Icon name={active ? "stop" : "microphone"} />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            aria-label="Choose pictures"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={addingPictures || pictures.length >= MAX_PICTURES}
            aria-label="Add picture"
            title="Add picture"
            className="flex size-10 shrink-0 items-center justify-center rounded-full border border-foreground/20 transition-colors hover:bg-foreground/5 disabled:opacity-40"
          >
            <Icon name="paperclip" />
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
          {/* Outside the button, which fades while a message is on its way. */}
          <div className="relative ml-auto shrink-0">
            {casts > 0 && <Sparks key={casts} />}
            <button
              type="submit"
              disabled={!canSend}
              aria-label="Send"
              title="Send"
              className="gem flex size-10 items-center justify-center rounded-full transition hover:brightness-125 disabled:opacity-40"
            >
              <Icon name="arrowUp" />
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
