import type { Metadata } from "next";
import { Suspense } from "react";
import { redirectPath } from "@/lib/access/redirect-path";
import { Dungeon } from "@/lib/components/dungeon";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Enter the passcode" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Dungeon className="max-w-md justify-center gap-8 py-10">
      <h1 className="text-center text-4xl font-bold tracking-wide">Pantheon</h1>
      <Suspense>
        <Login searchParams={searchParams} />
      </Suspense>
    </Dungeon>
  );
}

async function Login({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  return <LoginForm redirectUri={redirectPath((await searchParams).redirect_uri)} />;
}
