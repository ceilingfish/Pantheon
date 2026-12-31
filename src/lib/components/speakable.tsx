"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { useSpeechRecognition } from "@/lib/hooks/use-speech-recognition";
import { Icon } from "./icon";

type TextBox = HTMLInputElement | HTMLTextAreaElement;

/** Changes a text box as typing would, so that React hears about it. */
function enterText(box: TextBox, text: string) {
  const { prototype } =
    box instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(box, text);
  box.dispatchEvent(new Event("input", { bubbles: true }));
  // Keep the newest words visible.
  box.scrollLeft = box.scrollWidth;
}

/** Adds a microphone to the text box inside it. Speech goes after what's there. */
export function Speakable({ label, children }: { label: string; children: ReactNode }) {
  const { status, text, error, start, stop, setText, reset } = useSpeechRecognition();
  const wrapperRef = useRef<HTMLDivElement>(null);
  /** What speech last left in the box, or null before anything is spoken. */
  const enteredRef = useRef<string>(null);
  const active = status !== "idle";
  const action = `${active ? "Stop" : "Speak"}: ${label}`;

  const findBox = () => wrapperRef.current?.querySelector<TextBox>("input, textarea");

  function handleStart() {
    const box = findBox();
    if (!box) return;
    enteredRef.current = box.value;
    setText(box.value);
    start();
  }

  useEffect(() => {
    const box = findBox();
    if (!box || enteredRef.current === null) return;
    // The box now shows something else, such as the next trap after one was removed.
    if (box.value !== enteredRef.current) {
      enteredRef.current = null;
      reset();
      return;
    }
    const entered = box.maxLength >= 0 ? text.slice(0, box.maxLength) : text;
    if (entered === box.value) return;
    enteredRef.current = entered;
    enterText(box, entered);
  }, [text, reset]);

  // Speech rewrites its latest words as it goes, which would fight typing.
  useEffect(() => {
    const box = findBox();
    if (!box || !active) return;
    box.readOnly = true;
    return () => {
      box.readOnly = false;
    };
  }, [active]);

  return (
    <div className="min-w-0 flex-1">
      <div
        ref={wrapperRef}
        className="relative flex [&>input]:pr-11 [&>textarea]:pr-11"
      >
        {children}
        <button
          type="button"
          onClick={active ? stop : handleStart}
          disabled={status === "stopping"}
          aria-label={action}
          title={action}
          className={`absolute right-1.5 top-[5px] flex size-8 items-center justify-center rounded-full transition-colors disabled:opacity-40 ${
            active
              ? "bg-red-700 text-white hover:bg-red-800"
              : "text-foreground/70 hover:bg-foreground/10 hover:text-foreground"
          } ${status === "listening" ? "motion-safe:animate-pulse" : ""}`}
        >
          <Icon name={active ? "stop" : "microphone"} />
        </button>
      </div>
      <p role="status" className="sr-only">
        {status === "listening" && "Listening…"}
      </p>
      {error && (
        <p role="alert" className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
