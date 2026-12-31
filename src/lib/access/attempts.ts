import "server-only";
import { isIPv6 } from "node:net";
import { getRedis } from "@/lib/redis";

const keysFor = (network: string) => [`login:failures:${network}`, `login:lock:${network}`];

// The tenth failure locks for a minute, and each one after doubles it, up to a
// day. Failures are forgotten after two days, which has to be longer than that.
// Redis runs a script in one go, so attempts sent together are still counted.
const COUNT_ATTEMPT = `
local wait = redis.call("PTTL", KEYS[2])
if wait > 0 then return {0, wait} end
local failures = redis.call("INCR", KEYS[1])
redis.call("EXPIRE", KEYS[1], 172800)
if failures < 10 then return {1, 0} end
local seconds = math.min(86400, 60 * 2 ^ math.min(failures - 10, 11))
redis.call("SET", KEYS[2], "1", "EX", seconds)
return {1, seconds * 1000}
`;

/**
 * Counts an attempt as a failure before the passcode is checked, so that sending
 * many at once can't get past the limit. Call clearAttempts if it was right.
 * If it isn't allowed, the passcode mustn't be checked at all. `wait` is how
 * many milliseconds any lockout has left.
 */
export async function startAttempt(network: string) {
  const redis = await getRedis();
  const reply = await redis.eval(COUNT_ATTEMPT, { keys: keysFor(network) });
  const [allowed, wait] = reply as [number, number];
  return { allowed: allowed === 1, wait };
}

export async function clearAttempts(network: string) {
  await (await getRedis()).del(keysFor(network));
}

/**
 * What to count attempts by. One connection usually has a whole /64 of IPv6
 * addresses to pick from, so those are counted together.
 */
export function networkOf(address: string) {
  const ip = address.trim().toLowerCase().replace(/^::ffff:(?=\d+\.)/, "");
  if (!isIPv6(ip)) return ip;
  const [start, end] = ip.split("::").map((part) => part.split(":").filter(Boolean));
  const zeros = end ? Array(8 - start.length - end.length).fill("0") : [];
  const groups = [...start, ...zeros, ...(end ?? [])].slice(0, 4);
  return `${groups.map((group) => parseInt(group, 16).toString(16)).join(":")}::/64`;
}

/** Says how long some milliseconds are, such as "2 minutes", rounded up. */
export function describeWait(wait: number) {
  const minutes = Math.max(1, Math.ceil(wait / 60_000));
  const [count, unit] =
    minutes < 60 ? [minutes, "minute"] : [Math.ceil(minutes / 60), "hour"];
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}
