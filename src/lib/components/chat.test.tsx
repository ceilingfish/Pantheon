import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Chat, type SendResult } from "./chat";
import type { SpeechRecognitionLike } from "@/lib/hooks/use-speech-recognition";

// jsdom can't decode or draw pictures.
vi.mock("@/lib/pictures", () => ({
  MAX_PICTURES: 3,
  shrinkPicture: async (file: File) => {
    if (file.type !== "image/png") throw new Error("Can't open it");
    return file;
  },
}));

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
const input = () => screen.getByRole("textbox", { name: "Message" });
const type = (value: string) => fireEvent.change(input(), { target: { value } });
const log = () => screen.getByRole("log");
const sendMessage = vi.fn<
  (text: string, promptId?: string, pictures?: File[]) => Promise<SendResult>
>();
const settle = () => act(async () => {});

describe("Chat", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sendMessage.mockReset().mockResolvedValue({ ok: true, reply: "Message received." });
    vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
    let nextUrl = 0;
    URL.createObjectURL = () => `blob:${nextUrl++}`;
    URL.revokeObjectURL = () => {};
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("replaces interim text with the final result", () => {
    render(<Chat sendMessageAction={sendMessage} />);
    click("Speak");
    recognition.say({ text: "hello word", final: false });
    expect(input()).toHaveValue("hello word");
    recognition.say(
      { text: "hello world", final: true },
      { text: " how are", final: false },
    );
    expect(input()).toHaveValue("hello world how are");
  });

  it("restarts after silence and keeps the transcript", () => {
    render(<Chat sendMessageAction={sendMessage} />);
    click("Speak");
    recognition.say({ text: "one", final: true });
    recognition.fail("no-speech");
    recognition.end();
    act(() => vi.advanceTimersByTime(1000));
    expect(recognition.start).toHaveBeenCalledTimes(2);
    recognition.say({ text: "two", final: true });
    expect(input()).toHaveValue("one two");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps unfinalised words and does not restart once stopped", () => {
    render(<Chat sendMessageAction={sendMessage} />);
    click("Speak");
    recognition.say({ text: "last words", final: false });
    click("Stop");
    recognition.end();
    act(() => vi.advanceTimersByTime(1000));
    expect(recognition.start).toHaveBeenCalledTimes(1);
    expect(input()).toHaveValue("last words");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("can be stopped while waiting to restart", () => {
    render(<Chat sendMessageAction={sendMessage} />);
    click("Speak");
    recognition.end();
    click("Stop");
    act(() => vi.advanceTimersByTime(1000));
    expect(recognition.start).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("explains a blocked microphone and stops", () => {
    render(<Chat sendMessageAction={sendMessage} />);
    click("Speak");
    recognition.fail("not-allowed");
    recognition.end();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole("alert")).toHaveTextContent("blocked");
    expect(recognition.start).toHaveBeenCalledTimes(1);
  });

  it("releases the microphone on unmount", () => {
    const { unmount } = render(<Chat sendMessageAction={sendMessage} />);
    click("Speak");
    unmount();
    expect(recognition.abort).toHaveBeenCalled();
  });

  it("reports an unsupported browser", () => {
    vi.stubGlobal("webkitSpeechRecognition", undefined);
    render(<Chat sendMessageAction={sendMessage} />);
    click("Speak");
    expect(screen.getByRole("alert")).toHaveTextContent("doesn't support");
  });

  it("adds a typed message and its acknowledgement to the conversation", async () => {
    render(<Chat sendMessageAction={sendMessage} />);
    type("  hello  ");
    click("Send");
    expect(log()).toHaveTextContent("You: hello");
    expect(log()).toHaveTextContent("Thinking…");
    expect(input()).toHaveValue("");
    await settle();
    expect(sendMessage).toHaveBeenCalledExactlyOnceWith("hello", undefined, []);
    expect(log()).toHaveTextContent("Reply: Message received.");
    expect(log()).not.toHaveTextContent("Thinking…");

    type("again");
    click("Send");
    await settle();
    expect(log()).toHaveTextContent(/hello.*received.*again.*received/);
  });

  it("sends on Enter but not Shift+Enter, and never sends blank text", async () => {
    render(<Chat sendMessageAction={sendMessage} />);
    type("   ");
    fireEvent.keyDown(input(), { key: "Enter" });
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    type("hello");
    fireEvent.keyDown(input(), { key: "Enter", shiftKey: true });
    expect(sendMessage).not.toHaveBeenCalled();
    fireEvent.keyDown(input(), { key: "Enter" });
    await settle();
    expect(sendMessage).toHaveBeenCalledExactlyOnceWith("hello", undefined, []);
  });

  it("adds speech to typed text and stops listening when sent", async () => {
    render(<Chat sendMessageAction={sendMessage} />);
    type("typed");
    click("Speak");
    recognition.say({ text: "then spoken", final: false });
    click("Send");
    expect(recognition.abort).toHaveBeenCalled();
    recognition.say({ text: "then spoken", final: true });
    recognition.end();
    await settle();
    expect(sendMessage).toHaveBeenCalledExactlyOnceWith("typed then spoken", undefined, []);
    expect(input()).toHaveValue("");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("keeps a message that failed and can send it again", async () => {
    sendMessage.mockRejectedValueOnce(new Error("offline"));
    render(<Chat sendMessageAction={sendMessage} />);
    type("hello");
    click("Send");
    await settle();
    expect(log()).toHaveTextContent("Couldn't send.");
    click("Try again");
    await settle();
    expect(sendMessage).toHaveBeenCalledTimes(2);
    expect(log()).toHaveTextContent("Message received.");
    expect(log()).not.toHaveTextContent("Couldn't send.");
  });

  it("shows why a stored message failed and retries it by id", async () => {
    sendMessage.mockResolvedValueOnce({
      ok: false,
      error: "The AI is busy.",
      promptId: "prompt-1",
    });
    render(<Chat sendMessageAction={sendMessage} />);
    type("hello");
    click("Send");
    await settle();
    expect(log()).toHaveTextContent("The AI is busy.");
    click("Try again");
    await settle();
    expect(sendMessage).toHaveBeenLastCalledWith("hello", "prompt-1", []);
    expect(log()).toHaveTextContent("Message received.");
  });

  it("shows the earlier conversation", () => {
    render(
      <Chat
        sendMessageAction={sendMessage}
        initialMessages={[
          { id: "a", role: "user", text: "Give it wings", status: "sent" },
          { id: "b", role: "assistant", text: "It can fly now!", status: "sent" },
        ]}
      />,
    );
    expect(log()).toHaveTextContent("You: Give it wingsReply: It can fly now!");
  });

  const png = (name: string) => new File(["x"], name, { type: "image/png" });
  const choose = async (...files: File[]) => {
    fireEvent.change(screen.getByLabelText("Choose pictures"), {
      target: { files },
    });
    await settle();
  };

  it("sends pictures without any text, then clears them", async () => {
    render(<Chat sendMessageAction={sendMessage} />);
    const [first, second] = [png("a.png"), png("b.png")];
    await choose(first, second);
    click("Remove picture 1");
    click("Send");
    await settle();
    expect(sendMessage).toHaveBeenCalledExactlyOnceWith(
      "Make my monster look like this!",
      undefined,
      [second],
    );
    expect(screen.getByAltText("Picture you added")).toBeInTheDocument();
    expect(screen.queryByAltText("Picture 1 to send")).toBeNull();
  });

  it("adds pictures dropped anywhere on the page", async () => {
    render(<Chat sendMessageAction={sendMessage} />);
    const dataTransfer = { types: ["Files"], files: [png("a.png")] };
    // fireEvent returns false when the browser's own handling is prevented.
    expect(fireEvent.dragOver(document.body, { dataTransfer })).toBe(false);
    expect(screen.getByText("Drop pictures to add them")).toBeInTheDocument();
    expect(fireEvent.drop(document.body, { dataTransfer })).toBe(false);
    await settle();
    expect(screen.queryByText("Drop pictures to add them")).toBeNull();
    expect(screen.getByAltText("Picture 1 to send")).toBeInTheDocument();
  });

  it("leaves dragged text to the browser", () => {
    render(<Chat sendMessageAction={sendMessage} />);
    const dataTransfer = { types: ["text/plain"], files: [] };
    expect(fireEvent.dragOver(input(), { dataTransfer })).toBe(true);
    expect(fireEvent.drop(input(), { dataTransfer })).toBe(true);
    expect(screen.queryByText("Drop pictures to add them")).toBeNull();
  });

  it("explains pictures that can't be opened or don't fit", async () => {
    render(<Chat sendMessageAction={sendMessage} />);
    await choose(new File(["x"], "a.txt", { type: "text/plain" }));
    expect(screen.getByRole("alert")).toHaveTextContent("couldn't be opened");
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    await choose(png("a.png"), png("b.png"), png("c.png"), png("d.png"));
    expect(screen.getByRole("alert")).toHaveTextContent("3 pictures");
    expect(screen.getAllByAltText(/to send/)).toHaveLength(3);
  });
});
