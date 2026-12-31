import { fireEvent, render, screen } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeRecognition, recognition } from "@/lib/hooks/fake-recognition";
import { NumberField, TextAreaField, TextField } from "./form-fields";

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const box = (name: string) => screen.getByRole("textbox", { name });

/** Boxes whose text React holds, where the first can be removed. */
function Traps() {
  const [traps, setTraps] = useState(["Pit", "Darts"]);
  return (
    <>
      {traps.map((trap, index) => (
        <TextField
          key={index}
          label={`Trap ${index + 1}`}
          value={trap}
          onChange={(event) => setTraps(traps.with(index, event.target.value))}
        />
      ))}
      <button onClick={() => setTraps(traps.slice(1))}>Remove</button>
      <output>{traps.join()}</output>
    </>
  );
}

describe("Speakable", () => {
  beforeEach(() => void vi.stubGlobal("webkitSpeechRecognition", FakeRecognition));
  afterEach(() => void vi.unstubAllGlobals());

  const show = (children: ReactNode) => render(<form aria-label="Form">{children}</form>);

  it("adds speech after the text in a box that React controls", () => {
    render(<Traps />);
    click("Speak: Trap 1");
    expect(box("Trap 1")).toHaveAttribute("readonly");
    recognition.say({ text: "of spies", final: false });
    recognition.say({ text: "of spikes", final: true });
    expect(screen.getByText("Pit of spikes,Darts")).toBeInTheDocument();
    click("Stop: Trap 1");
    recognition.end();
    expect(box("Trap 1")).not.toHaveAttribute("readonly");
  });

  it("adds speech to a box that is read when saved, keeping what was typed between", () => {
    show(<TextAreaField label="What it does" name="effect" defaultValue="It burns" />);
    click("Speak: What it does");
    recognition.say({ text: "slowly", final: false });
    click("Stop: What it does");
    recognition.end();
    fireEvent.change(box("What it does"), { target: { value: "It burns fast" } });
    click("Speak: What it does");
    recognition.say({ text: "and bright", final: true });
    expect(screen.getByRole("form")).toHaveFormValues({
      effect: "It burns fast and bright",
    });
  });

  it("stops one box when another starts", () => {
    render(<Traps />);
    click("Speak: Trap 1");
    const first = recognition;
    first.say({ text: "of doom", final: false });
    click("Speak: Trap 2");
    expect(first.stop).toHaveBeenCalledOnce();
    first.fail("aborted");
    first.end();
    recognition.say({ text: "of ice", final: true });
    expect(screen.getByText("Pit of doom,Darts of ice")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("stops instead of overwriting when the box comes to show something else", () => {
    render(<Traps />);
    click("Speak: Trap 1");
    recognition.say({ text: "of spikes", final: true });
    click("Remove");
    recognition.say({ text: "and snakes", final: true });
    expect(screen.getByRole("button", { name: "Speak: Trap 1" })).toBeEnabled();
    expect(box("Trap 1")).toHaveValue("Darts");
    expect(recognition.abort).toHaveBeenCalledOnce();
  });

  it("keeps to the longest text allowed", () => {
    show(<TextField label="Name" maxLength={8} />);
    click("Speak: Name");
    recognition.say({ text: "Emberbrand", final: true });
    expect(box("Name")).toHaveValue("Emberbra");
  });

  it("says why it can't listen, and leaves numbers to the keyboard", () => {
    show(
      <>
        <TextField label="Name" />
        <NumberField label="How many" />
      </>,
    );
    expect(screen.getAllByRole("button")).toHaveLength(1);
    click("Speak: Name");
    recognition.fail("not-allowed");
    recognition.end();
    expect(screen.getByRole("alert")).toHaveTextContent("Microphone access is blocked");
  });
});
