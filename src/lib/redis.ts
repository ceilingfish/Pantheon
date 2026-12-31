import "server-only";
import { once } from "node:events";
import { createClient } from "redis";

const TIMEOUT = 5_000;

function connect() {
  const url = process.env.REDIS_URL;
  // Without this, the client would quietly try localhost.
  if (!url) throw new Error("REDIS_URL is not set");
  const client = createClient({
    url,
    // Fail while disconnected, rather than leaving requests waiting.
    disableOfflineQueue: true,
    commandOptions: { timeout: TIMEOUT },
    socket: { connectTimeout: TIMEOUT },
  });
  // It reconnects by itself, but an unhandled error event would stop the app.
  client.on("error", (error) => console.error("Redis:", error));
  client.connect().catch(() => {});
  return client;
}

// Hot reloading re-runs this module, so keep one connection across reloads.
const globals = globalThis as typeof globalThis & {
  redis?: ReturnType<typeof connect>;
};

export async function getRedis() {
  const client = (globals.redis ??= connect());
  if (!client.isReady) {
    await once(client, "ready", { signal: AbortSignal.timeout(TIMEOUT) });
  }
  return client;
}
