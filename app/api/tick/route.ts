import { NextResponse } from "next/server";
import { safeEqual } from "@/lib/auth";
import { getDeps } from "@/lib/deps";
import { tick } from "@/lib/scheduler/tick";
import { pollReplies } from "@/lib/inbox/pollReplies";
import { retryFailedReadings } from "@/lib/guests/retryFailedReadings";

export const dynamic = "force-dynamic";

async function handle(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const m = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "");
  if (!secret || !m || !safeEqual(m[1], secret)) {
    console.warn(`[tick] rejected: ${m ? "wrong secret" : "no Bearer header"} (${req.method})`); // shows a misconfigured cron in the logs
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const deps = await getDeps();
  // Read new replies from the host's Gmail first, so this pass sees them. A Gmail problem must not stop the sending.
  let replies: unknown = "inbox not configured";
  if (deps.inbox) {
    try { replies = await pollReplies(deps, deps.inbox); } catch (e) { replies = { error: (e as Error).message }; console.error("pollReplies failed", e); }
  }
  // Re-read replies the AI reader failed on, before reminders, so a guest who replied is not chased.
  let reread: unknown = 0;
  try { reread = await retryFailedReadings(deps); } catch (e) { reread = { error: (e as Error).message }; console.error("retryFailedReadings failed", e); }
  const result = { ...(await tick(deps)), replies, reread };
  console.log(`[tick] ok ${req.method} ${JSON.stringify(result)}`); // one line per scheduler run, so the cron can be checked in the logs
  return NextResponse.json(result);
}
export const POST = handle;
export const GET = handle; // Vercel Cron issues GET with Authorization: Bearer $CRON_SECRET
