/**
 * Draws an icon for every monster, weapon and spell whose default picture doesn't
 * have one. Run it with `pnpm icons:generate`. It's safe to run again, or while the
 * app is running: only missing icons are drawn.
 */
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";

// Runs outside Next.js, so .env.local isn't loaded for us. This has to come before
// anything that connects to the database. Variables already set take precedence.
if (existsSync(".env.local")) loadEnvFile(".env.local");

/** Enough to be quick without upsetting the image model's rate limit. */
const AT_ONCE = 4;

async function main() {
  const { asc, inArray } = await import("drizzle-orm");
  const { db } = await import("@/lib/db");
  const { monsters } = await import("@/lib/db/schema");
  const { claimIcons, drawIcons, ICON_KINDS } = await import("@/lib/monsters/icons");

  const waiting = await db
    .select({ id: monsters.id, kind: monsters.kind, name: monsters.name })
    .from(monsters)
    .where(inArray(monsters.kind, ICON_KINDS))
    .orderBy(asc(monsters.kind), asc(monsters.name));
  console.log(`Checking ${waiting.length} monsters, weapons and spells…`);

  const totals = { drawn: 0, skipped: 0, failed: 0 };
  async function work() {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      // Claimed one at a time, so stopping early doesn't hold up the rest.
      const claimed = await claimIcons(next.id);
      if (claimed.length === 0) {
        totals.skipped++;
        continue;
      }
      const drawn = (await drawIcons(claimed)) === claimed.length;
      totals[drawn ? "drawn" : "failed"]++;
      console.log(`${drawn ? "✓" : "✗"} ${next.kind}: ${next.name ?? "unnamed"}`);
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work));

  console.log(
    `${totals.drawn} drawn, ${totals.failed} failed, ${totals.skipped} skipped because they have an icon, or no finished picture.`,
  );
  // Exiting also closes the database connections.
  process.exit(totals.failed > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
