import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TextEditor } from "./text-editor";

const onSave = vi.fn<(value: string) => Promise<void>>();
const onCancel = vi.fn();
const input = () => screen.getByLabelText("Name");
const type = (value: string) => fireEvent.change(input(), { target: { value } });
const save = () =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
  });

describe("TextEditor", () => {
  beforeEach(() => {
    onSave.mockReset().mockResolvedValue();
    onCancel.mockReset();
    render(
      <TextEditor
        label="Name"
        value="Gloop"
        maxLength={100}
        onSave={onSave}
        onCancel={onCancel}
      />,
    );
  });

  it("saves the edited text without spaces around it", async () => {
    expect(input()).toHaveValue("Gloop");
    type("  Gloopier ");
    await save();
    expect(onSave).toHaveBeenCalledExactlyOnceWith("Gloopier");
  });

  it("can't save blank text, and cancels on Escape", () => {
    type("  ");
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    fireEvent.keyDown(input(), { key: "Escape" });
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("keeps the edit when saving fails", async () => {
    onSave.mockRejectedValueOnce(new Error("offline"));
    type("Blob");
    await save();
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't save");
    expect(input()).toHaveValue("Blob");
  });
});
