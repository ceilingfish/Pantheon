"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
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
  if (!isPasscode(String(data.get("passcode") ?? ""))) {
    return failed("That isn't the passcode. Try again.");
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
