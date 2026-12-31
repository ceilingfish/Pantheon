import "server-only";
import { cookies } from "next/headers";
import { ACCESS_COOKIE, isValidToken } from "./token";

/**
 * Stops a server action unless the passcode has been entered. The proxy can't be
 * relied on for this, because it lets requests to /login through.
 */
export async function requireAccess() {
  if (!isValidToken((await cookies()).get(ACCESS_COOKIE)?.value)) {
    throw new Error("The passcode hasn't been entered");
  }
}
