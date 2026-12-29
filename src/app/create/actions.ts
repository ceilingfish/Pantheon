"use server";

/** Acknowledges a chat message. The returned text is shown as the reply. */
export async function sendMessage(text: string): Promise<string> {
  // Server actions are public endpoints, so the argument can be anything.
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("A message needs some text.");
  }
  return "Message received.";
}
