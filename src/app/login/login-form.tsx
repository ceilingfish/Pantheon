"use client";

import { useActionState } from "react";
import { TextField } from "@/lib/components/form-fields";
import { login } from "./actions";

export function LoginForm({ redirectUri }: { redirectUri: string }) {
  const [{ attempts, error }, action, pending] = useActionState(login, { attempts: 0 });

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="redirect_uri" value={redirectUri} />
      <TextField
        // A new box after a wrong passcode, which also stops listening.
        key={attempts}
        label="Passcode"
        name="passcode"
        placeholder="Type or speak the passcode"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={200}
        required
        autoFocus
      />
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="spell h-12 rounded-full px-6 font-bold transition hover:brightness-125 disabled:opacity-40"
      >
        {pending ? "Checking…" : "Enter"}
      </button>
    </form>
  );
}
