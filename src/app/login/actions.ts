"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { clearAttempts, describeWait, networkOf, startAttempt } from "@/lib/access/attempts";
import { redirectPath } from "@/lib/access/redirect-path";
import {
  ACCESS_COOKIE,
  ACCESS_SECONDS,
  createToken,
  hasPasscode,
  isPasscode,
} from "@/lib/access/token";

export interface LoginState {
  attempts: number;
  error?: string;
}

/** Lets the browser in, if it sent the right passcode. */
export async function login(
  { attempts }: LoginState,
  data: FormData,
): Promise<LoginState> {
  const failed = (error: string) => ({ attempts: attempts + 1, error });
  if (!hasPasscode()) return failed("The passcode isn't set up yet: PASSCODE is missing.");

  // Railway sets this header. Without it, as in development, everybody shares a count.
  const network = networkOf((await headers()).get("x-real-ip") ?? "unknown");
  try {
    const { allowed, wait } = await startAttempt(network);
    if (!allowed || !isPasscode(String(data.get("passcode") ?? ""))) {
      return failed(
        wait
          ? `Too many wrong passcodes. Try again in ${describeWait(wait)}.`
          : "That isn't the passcode. Try again.",
      );
    }
    await clearAttempts(network);
  } catch (error) {
    // Letting people guess without a count would undo the limit.
    console.error("Couldn't count a login attempt", error);
    return failed("The passcode can't be checked at the moment. Try again soon.");
  }

  (await cookies()).set(ACCESS_COOKIE, createToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_SECONDS,
  });
  redirect(redirectPath(data.get("redirect_uri")));
}

/** Forgets the passcode in this browser. */
export async function logout() {
  (await cookies()).delete(ACCESS_COOKIE);
  redirect("/login");
}
