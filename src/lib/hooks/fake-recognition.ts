import { act } from "@testing-library/react";
import { vi } from "vitest";
import type { SpeechRecognitionLike } from "./use-speech-recognition";

/** The one made most recently. */
export let recognition: FakeRecognition;

export class FakeRecognition implements SpeechRecognitionLike {
  continuous = false;
  interimResults = false;
  lang = "";
  onstart: SpeechRecognitionLike["onstart"] = null;
  onresult: SpeechRecognitionLike["onresult"] = null;
  onerror: SpeechRecognitionLike["onerror"] = null;
  onend: SpeechRecognitionLike["onend"] = null;
  start = vi.fn(() => this.onstart?.());
  stop = vi.fn();
  abort = vi.fn();

  constructor() {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    recognition = this;
  }

  say(...results: { text: string; final: boolean }[]) {
    act(() =>
      this.onresult?.({
        resultIndex: 0,
        results: results.map(({ text, final }) =>
          Object.assign([{ transcript: text, confidence: 1 }], {
            isFinal: final,
          }),
        ) as unknown as SpeechRecognitionResultList,
      }),
    );
  }
  fail(error: string) {
    act(() => this.onerror?.({ error }));
  }
  end() {
    act(() => this.onend?.());
  }
}
