import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export const ACCESS_COOKIE = "pantheon_access";
export const ACCESS_SECONDS = 60 * 60 * 24 * 30;

/** Ignores what speech recognition can't be relied on for: case, spaces and punctuation. */
function normalise(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
}

/** The passcode that lets people in, or undefined if none is set, when nobody gets in. */
function passcode() {
  return normalise(process.env.PASSCODE ?? "") || undefined;
}

export const hasPasscode = () => passcode() !== undefined;

/** Signed with the passcode, so changing it signs everybody out. */
const sign = (key: string, message: string) =>
  createHmac("sha256", key).update(message).digest();

export function isPasscode(attempt: string) {
  const key = passcode();
  if (!key) return false;
  // Hashing first makes the lengths match, which timingSafeEqual needs.
  return timingSafeEqual(sign(key, normalise(attempt)), sign(key, key));
}

/** Makes the cookie's value: when it expires, and a signature to prove we set it. */
export function createToken(now = Date.now()) {
  const key = passcode();
  if (!key) throw new Error("PASSCODE is missing");
  const expires = String(now + ACCESS_SECONDS * 1000);
  return `${expires}.${sign(key, `access:${expires}`).toString("hex")}`;
}

export function isValidToken(token: string | undefined, now = Date.now()) {
  const key = passcode();
  const [, expires, signature] = /^(\d+)\.([0-9a-f]{64})$/.exec(token ?? "") ?? [];
  if (!key || !expires || Number(expires) <= now) return false;
  return timingSafeEqual(Buffer.from(signature, "hex"), sign(key, `access:${expires}`));
}

/** Lets the image optimiser fetch one picture, as it doesn't pass cookies on. */
export function createPictureKey(pathname: string) {
  const key = passcode();
  if (!key) throw new Error("PASSCODE is missing");
  return sign(key, `picture:${pathname}`).toString("hex");
}

export function isValidPictureKey(pathname: string, pictureKey: string | null) {
  const key = passcode();
  if (!key || !pictureKey || !/^[0-9a-f]{64}$/.test(pictureKey)) return false;
  return timingSafeEqual(Buffer.from(pictureKey, "hex"), sign(key, `picture:${pathname}`));
}
