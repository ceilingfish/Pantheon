import { useCallback, useEffect, useRef, useState } from "react";

// TypeScript's DOM lib has the result types but not SpeechRecognition itself.
export interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult:
    | ((event: {
        resultIndex: number;
        results: SpeechRecognitionResultList;
      }) => void)
    | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

export type SpeechStatus = "idle" | "starting" | "listening" | "stopping";

const RESTART_DELAY_MS = 250;

/** Stops whichever box on the page last started listening. */
let stopLatest: (() => void) | undefined;

const ERROR_MESSAGES: Record<string, string> = {
  "not-allowed":
    "Microphone access is blocked. Allow it in the browser's site settings and try again.",
  "service-not-allowed": "This browser has speech recognition turned off.",
  "audio-capture": "No microphone was found.",
  network: "Couldn't reach the browser's speech service. Check your connection.",
  "language-not-supported":
    "Your browser's language isn't supported for speech recognition.",
};

function append(transcript: string, text: string) {
  const addition = text.trim();
  if (!transcript || !addition) return transcript + addition;
  // Typed text may already end in a space or a new line.
  return /\s$/.test(transcript)
    ? transcript + addition
    : `${transcript} ${addition}`;
}

/** Editable text that speech is added to the end of. */
export function useSpeechRecognition() {
  const [status, setStatus] = useState<SpeechStatus>("idle");
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const keepListeningRef = useRef(false);
  const interimRef = useRef("");
  const restartTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const stop = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    keepListeningRef.current = false;

    // Between sessions nothing is running, so stop() would never fire onend.
    if (restartTimerRef.current !== undefined) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = undefined;
      recognitionRef.current = null;
      setStatus("idle");
      return;
    }

    setStatus("stopping");
    recognition.stop();
  }, []);

  const start = useCallback(() => {
    if (recognitionRef.current) return;
    setError(null);
    // Two boxes would hear the same words, and browsers only allow one session.
    stopLatest?.();
    stopLatest = stop;

    const Recognition =
      window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) {
      setError("This browser doesn't support speech recognition. Try Chrome.");
      return;
    }

    const recognition = new Recognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = navigator.language;

    const updateInterim = (text: string) => {
      interimRef.current = text;
      setInterim(text);
    };

    recognition.onstart = () => {
      if (keepListeningRef.current) setStatus("listening");
    };

    recognition.onresult = (event) => {
      let finalText = "";
      let interimText = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) finalText = append(finalText, result[0].transcript);
        else interimText += result[0].transcript;
      }
      if (finalText) setTranscript((current) => append(current, finalText));
      updateInterim(interimText);
    };

    recognition.onerror = (event) => {
      // Silence is normal: the session ends and onend starts a new one.
      if (event.error === "no-speech") return;
      // Starting to speak somewhere else cuts this session short.
      if (event.error === "aborted" && !keepListeningRef.current) return;
      keepListeningRef.current = false;
      setError(
        ERROR_MESSAGES[event.error] ??
          `Speech recognition stopped (${event.error}).`,
      );
    };

    recognition.onend = () => {
      // Keep words the browser never finalised before the session ended.
      const pending = interimRef.current;
      if (pending) setTranscript((current) => append(current, pending));
      updateInterim("");

      // Browsers end sessions after silence or a time limit, even when
      // continuous is set, so restart until the user asks to stop.
      if (keepListeningRef.current) {
        restartTimerRef.current = setTimeout(
          () => {
            restartTimerRef.current = undefined;
            recognition.start();
          },
          RESTART_DELAY_MS,
        );
        return;
      }
      recognitionRef.current = null;
      setStatus("idle");
    };

    recognitionRef.current = recognition;
    keepListeningRef.current = true;
    setStatus("starting");
    recognition.start();
  }, [stop]);

  const discardSession = useCallback(() => {
    clearTimeout(restartTimerRef.current);
    restartTimerRef.current = undefined;
    keepListeningRef.current = false;
    interimRef.current = "";
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (!recognition) return;
    recognition.onstart = null;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    recognition.abort();
  }, []);

  /** Empties the text and stops listening, dropping any late results. */
  const reset = useCallback(() => {
    discardSession();
    setTranscript("");
    setInterim("");
    setError(null);
    setStatus("idle");
  }, [discardSession]);

  useEffect(() => discardSession, [discardSession]);

  return {
    status,
    text: append(transcript, interim),
    error,
    start,
    stop,
    setText: setTranscript,
    reset,
  };
}
