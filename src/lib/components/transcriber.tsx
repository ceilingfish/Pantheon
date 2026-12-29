"use client";

import { type SpeechStatus, useSpeechRecognition } from "@/lib/hooks/use-speech-recognition";

const STATUS_TEXT: Record<SpeechStatus, string> = {
  idle: "Not listening",
  starting: "Waiting for the microphone…",
  listening: "Listening…",
  stopping: "Finishing…",
};

const secondaryButton =
  "h-12 rounded-full border border-foreground/20 px-5 font-medium transition-colors hover:bg-foreground/5 disabled:opacity-40";

export function Transcriber() {
  const { status, transcript, interim, error, start, stop, clear } =
    useSpeechRecognition();
  const active = status !== "idle";

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={active ? stop : start}
          disabled={status === "stopping"}
          className="h-12 rounded-full bg-foreground px-6 font-medium text-background transition-opacity hover:opacity-85 disabled:opacity-40"
        >
          {active ? "Stop" : "Start talking"}
        </button>
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(transcript)}
          disabled={!transcript}
          className={secondaryButton}
        >
          Copy
        </button>
        <button
          type="button"
          onClick={clear}
          disabled={!transcript}
          className={secondaryButton}
        >
          Clear
        </button>
        <p role="status" className="flex items-center gap-2 text-foreground/70">
          <span
            aria-hidden
            className={`size-2.5 rounded-full ${
              status === "listening"
                ? "bg-red-500 motion-safe:animate-pulse"
                : "bg-foreground/30"
            }`}
          />
          {STATUS_TEXT[status]}
        </p>
      </div>

      {error && (
        <p role="alert" className="text-red-700 dark:text-red-400">
          {error}
        </p>
      )}

      <section
        aria-label="Transcript"
        className="min-h-64 whitespace-pre-wrap rounded-2xl border border-foreground/15 p-6 text-lg leading-8"
      >
        {transcript || interim ? (
          <>
            {transcript}
            {transcript && interim && " "}
            {interim && (
              <span className="text-foreground/60 italic">{interim.trim()}</span>
            )}
          </>
        ) : (
          <span className="text-foreground/60">Your words will appear here.</span>
        )}
      </section>
    </>
  );
}
