import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { defineConfig } from "drizzle-kit";

// drizzle-kit runs outside Next.js, so .env.local isn't loaded for us.
// Variables already set in the environment take precedence.
if (existsSync(".env.local")) loadEnvFile(".env.local");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  // Only commands that connect need a URL; generate and check work offline.
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
