/** The AI sometimes writes "none" where it was asked to leave a field empty. */
export const orEmpty = (text: string) =>
  /^(none|no|n\/a|not required|-)\.?$/i.test(text.trim()) ? "" : text.trim();
