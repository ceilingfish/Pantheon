// Applies the migrations in drizzle/ without drizzle-kit, which isn't in the
// production image. Both record what they've applied in the same table.
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

const connectionString = process.env.DATABASE_URL;
// Without this, pg would quietly try localhost.
if (!connectionString) throw new Error("DATABASE_URL is not set");

const client = new Client({
  connectionString,
  connectionTimeoutMillis: 30_000,
});
await client.connect();
try {
  await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  console.log("Migrations are up to date");
} finally {
  await client.end();
}
