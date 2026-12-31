// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { clearAttempts, describeWait, networkOf, startAttempt } from "@/lib/access/attempts";
import { login } from "./actions";

const setCookie = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/redis", () => ({ getRedis: vi.fn() }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ set: setCookie }),
  headers: async () => new Headers({ "x-real-ip": "203.0.113.7" }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/access/attempts", async (original) => ({
  ...(await original<typeof import("@/lib/access/attempts")>()),
  startAttempt: vi.fn(),
  clearAttempts: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("PASSCODE", "Open sesame");
});

const A_MINUTE = 60_000;
function attempt(passcode: string) {
  const data = new FormData();
  data.set("passcode", passcode);
  return login({ attempts: 0 }, data);
}

it("lets in the right passcode and clears the count", async () => {
  // The last attempt before a lockout is allowed, and may be right.
  vi.mocked(startAttempt).mockResolvedValue({ allowed: true, wait: A_MINUTE });
  await attempt("open sesame");
  expect(startAttempt).toHaveBeenCalledWith("203.0.113.7");
  expect(clearAttempts).toHaveBeenCalledWith("203.0.113.7");
  expect(setCookie).toHaveBeenCalled();
});

it("says when a wrong passcode has started a lockout", async () => {
  vi.mocked(startAttempt).mockResolvedValueOnce({ allowed: true, wait: 0 });
  expect((await attempt("wrong")).error).toBe("That isn't the passcode. Try again.");
  vi.mocked(startAttempt).mockResolvedValueOnce({ allowed: true, wait: A_MINUTE });
  expect((await attempt("wrong")).error).toContain("Try again in 1 minute.");
  expect(clearAttempts).not.toHaveBeenCalled();
});

it("refuses even the right passcode during a lockout", async () => {
  vi.mocked(startAttempt).mockResolvedValue({ allowed: false, wait: A_MINUTE });
  expect((await attempt("open sesame")).error).toContain("Too many wrong passcodes");
  expect(setCookie).not.toHaveBeenCalled();
  expect(clearAttempts).not.toHaveBeenCalled();
});

it("lets nobody in when attempts can't be counted", async () => {
  vi.spyOn(console, "error").mockImplementationOnce(() => {});
  vi.mocked(startAttempt).mockRejectedValue(new Error("Redis is down"));
  expect((await attempt("open sesame")).error).toContain("can't be checked");
  expect(setCookie).not.toHaveBeenCalled();
});

it("counts the addresses of one connection together", () => {
  expect(networkOf("203.0.113.7")).toBe("203.0.113.7");
  expect(networkOf("::ffff:203.0.113.7")).toBe("203.0.113.7");
  expect(networkOf("2001:0DB8:1:2:3:4:5:6")).toBe("2001:db8:1:2::/64");
  expect(networkOf("2001:db8:1:2::9")).toBe("2001:db8:1:2::/64");
  expect(networkOf("2001:db8::9")).toBe("2001:db8:0:0::/64");
});

it("describes how long is left", () => {
  const wait = (minutes: number) => describeWait(minutes * A_MINUTE);
  expect([wait(0), wait(1.5), wait(60), wait(1440)]).toEqual([
    "1 minute",
    "2 minutes",
    "1 hour",
    "24 hours",
  ]);
});
