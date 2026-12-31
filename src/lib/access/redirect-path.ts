const BASE = "http://pantheon.invalid";

/** Where to go after the passcode: a path on this site, whatever was asked for. */
export function redirectPath(requested: unknown) {
  if (typeof requested !== "string" || !URL.canParse(requested, BASE)) return "/";
  const { origin, pathname, search, hash } = new URL(requested, BASE);
  // Browsers take a path that starts with two slashes to be another site.
  if (origin !== BASE || pathname.startsWith("//")) return "/";
  return pathname + search + hash;
}
