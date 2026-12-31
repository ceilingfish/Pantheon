// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";
import { redirectPath } from "./redirect-path";
import { ACCESS_COOKIE, ACCESS_SECONDS, createToken, isPasscode, isValidToken } from "./token";

vi.mock("server-only", () => ({}));

beforeEach(() => void vi.stubEnv("PASSCODE", "Open sesame"));
afterEach(() => void vi.unstubAllEnvs());

describe("the passcode", () => {
  it("is matched however speech recognition writes it", () => {
    expect(isPasscode("open Sesame.")).toBe(true);
    expect(isPasscode("Open, says me")).toBe(false);
    expect(isPasscode("")).toBe(false);
  });

  it("lets nobody in when it is missing or has no letters or numbers", () => {
    const token = createToken();
    for (const unusable of ["", " !? "]) {
      vi.stubEnv("PASSCODE", unusable);
      expect(isPasscode(unusable)).toBe(false);
      expect(isValidToken(token)).toBe(false);
    }
  });
});

describe("the cookie", () => {
  it("lasts until it expires, is altered or the passcode changes", () => {
    const token = createToken(0);
    expect(isValidToken(token, ACCESS_SECONDS * 1000 - 1)).toBe(true);
    expect(isValidToken(token, ACCESS_SECONDS * 1000)).toBe(false);
    expect(isValidToken(`9${token}`, 0)).toBe(false);
    expect(isValidToken(undefined)).toBe(false);
    vi.stubEnv("PASSCODE", "Abracadabra");
    expect(isValidToken(token, 0)).toBe(false);
  });
});

describe("redirectPath", () => {
  it("keeps paths on this site", () => {
    expect(redirectPath("/create?monster=1#top")).toBe("/create?monster=1#top");
  });

  it.each([
    "https://evil.example/",
    "//evil.example",
    "/\\evil.example",
    "/.//evil.example",
    "javascript:alert(1)",
    undefined,
    ["/create", "/"],
  ])("goes home instead of to %s", (requested) => {
    expect(redirectPath(requested)).toBe("/");
  });
});

describe("the proxy", () => {
  const send = (path: string, init: { method?: string; headers?: HeadersInit } = {}) =>
    proxy(new NextRequest(`http://localhost${path}`, init));
  const page = { headers: { accept: "text/html" } };

  it("sends somebody opening a page to log in, and back again afterwards", () => {
    const response = send("/create?monster=1", page);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost/login?redirect_uri=%2Fcreate%3Fmonster%3D1",
    );
  });

  it("refuses everything else without a valid cookie", () => {
    expect(send("/monsters/images/1").status).toBe(403);
    expect(send("/create", { ...page, method: "POST" }).status).toBe(403);
    expect(send("/", { headers: { cookie: `${ACCESS_COOKIE}=1.forged` } }).status).toBe(403);
  });

  it("lets in a valid cookie, and anybody to the login page and health check", () => {
    const cookie = `${ACCESS_COOKIE}=${createToken()}`;
    expect(send("/", { headers: { cookie } }).status).toBe(200);
    expect(send("/login").status).toBe(200);
    expect(send("/health").status).toBe(200);
  });

  it("lets the image optimiser fetch only the picture that was asked for", () => {
    const cookie = `${ACCESS_COOKIE}=${createToken()}`;
    const optimise = "/_next/image?url=%2Fmonsters%2Fimages%2F1&w=640&q=75";
    expect(send(optimise).status).toBe(403);

    const rewritten = send(optimise, { headers: { cookie } }).headers.get("x-middleware-rewrite");
    const picture = new URL(rewritten!).searchParams.get("url")!;
    expect(send(picture).status).toBe(200);
    expect(send(picture.replace("images/1", "images/2")).status).toBe(403);
    expect(send(picture.replace("/monsters/images/1", "/create")).status).toBe(403);
  });
});
