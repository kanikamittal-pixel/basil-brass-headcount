import { NextResponse } from "next/server";
import { getDeps } from "@/lib/deps";
import { ingestRoster } from "@/lib/roster/ingest";
import { sendInvites } from "@/lib/scheduler/tick";

const MAX_BYTES = 2 * 1024 * 1024;

const fail = (message: string, status: number) => NextResponse.json({ ok: false, errors: [], warnings: [], message }, { status });

export async function POST(req: Request) {
  let form: FormData;
  try { form = await req.formData(); } catch { return fail("Invalid upload.", 400); }
  const file = form.get("file");
  if (!(file instanceof File)) return fail("Please choose a file.", 400);
  if (file.size > MAX_BYTES) return fail("The file is larger than 2 MB.", 413);
  const deps = await getDeps();
  const result = await ingestRoster(deps, Buffer.from(await file.arrayBuffer()));
  // Invitations go out now, not at the next scheduler pass. If sending fails here, the scheduler retries within a minute.
  let invitesSent = 0;
  if (result.ok && result.eventId) {
    try { invitesSent = await sendInvites(deps, result.eventId); } catch (e) { console.error("[upload] immediate invites failed; the scheduler will retry", (e as Error).message); }
  }
  return NextResponse.json({ ...result, invitesSent });
}
