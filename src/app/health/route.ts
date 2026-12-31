import { connection } from "next/server";

// Railway keeps calling this after a deploy and restarts the app when it fails,
// so it leaves out the database: restarting the app wouldn't fix that.
export async function GET() {
  // Answer from the running server rather than prerendering at build time.
  await connection();
  return Response.json({ status: "ok" });
}
