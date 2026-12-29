import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Transcriber } from "./transcriber";
import type { SpeechRecognitionLike } from "@/lib/hooks/use-speech-recognition";

let recognition: FakeRecognition;

class FakeRecognition implements SpeechRecognitionLike {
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

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const transcript = () => screen.getByRole("region", { name: "Transcript" });

describe("Transcriber", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("replaces interim text with the final result", () => {
    render(<Transcriber />);
    click("Start talking");
    recognition.say({ text: "hello word", final: false });
    expect(transcript()).toHaveTextContent("hello word");
    recognition.say(
      { text: "hello world", final: true },
      { text: " how are", final: false },
    );
    expect(transcript().textContent).toBe("hello world how are");
  });

  it("restarts after silence and keeps the transcript", () => {
    render(<Transcriber />);
    click("Start talking");
    recognition.say({ text: "one", final: true });
    recognition.fail("no-speech");
    recognition.end();
    act(() => vi.advanceTimersByTime(1000));
    expect(recognition.start).toHaveBeenCalledTimes(2);
    recognition.say({ text: "two", final: true });
    expect(transcript().textContent).toBe("one two");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps unfinalised words and does not restart once stopped", () => {
    render(<Transcriber />);
    click("Start talking");
    recognition.say({ text: "last words", final: false });
    click("Stop");
    recognition.end();
    act(() => vi.advanceTimersByTime(1000));
    expect(recognition.start).toHaveBeenCalledTimes(1);
    expect(transcript().textContent).toBe("last words");
    expect(screen.getByRole("status")).toHaveTextContent("Not listening");
  });

  it("can be stopped while waiting to restart", () => {
    render(<Transcriber />);
    click("Start talking");
    recognition.end();
    click("Stop");
    act(() => vi.advanceTimersByTime(1000));
    expect(recognition.start).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toHaveTextContent("Not listening");
  });

  it("explains a blocked microphone and stops", () => {
    render(<Transcriber />);
    click("Start talking");
    recognition.fail("not-allowed");
    recognition.end();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole("alert")).toHaveTextContent("blocked");
    expect(recognition.start).toHaveBeenCalledTimes(1);
  });

  it("releases the microphone on unmount", () => {
    const { unmount } = render(<Transcriber />);
    click("Start talking");
    unmount();
    expect(recognition.abort).toHaveBeenCalled();
  });

  it("reports an unsupported browser", () => {
    vi.stubGlobal("webkitSpeechRecognition", undefined);
    render(<Transcriber />);
    click("Start talking");
    expect(screen.getByRole("alert")).toHaveTextContent("doesn't support");
  });
});
