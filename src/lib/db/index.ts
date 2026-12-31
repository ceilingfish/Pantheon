import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// Hot reloading re-runs this module, so keep one pool across reloads.
const globals = globalThis as typeof globalThis & { pgPool?: Pool };
const pool = (globals.pgPool ??= new Pool({
  connectionString: process.env.DATABASE_URL,
}));

export const db = drizzle(pool, { schema });
