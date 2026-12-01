/** The AI reader retries once: one temporary failure must not turn a clear reply into "unclear". */
import { afterEach, expect, it, vi } from "vitest";
import { readReply } from "@/lib/reader/readReply";

const ok = (reading: object) => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(reading) } }] }), { status: 200 });
const yes = { attendance: "yes", plus_ones: 1, dietary: ["vegan"], plus_one_dietary: [], opt_out: false, confidence: 0.95, evidence: "Yes, coming with a friend" };
const input = { guestName: "Asha", emailBody: "Yes, coming with a friend. I'm vegan.", isClarificationReply: false };
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("a failed first call (HTTP 502) is retried and the reply is read normally", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const f = vi.fn().mockResolvedValueOnce(new Response("bad gateway", { status: 502 })).mockResolvedValueOnce(ok(yes));
  vi.stubGlobal("fetch", f);
  const out = await readReply(input);
  expect(f).toHaveBeenCalledTimes(2);
  expect(out.reading).toMatchObject({ attendance: "yes", plus_ones: 1, dietary: ["vegan"] });
});

it("a response that is not JSON on the first try is retried too", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const f = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ message: { content: "sorry, not json" } }] }), { status: 200 })).mockResolvedValueOnce(ok(yes));
  vi.stubGlobal("fetch", f);
  expect((await readReply(input)).reading.attendance).toBe("yes");
});

it("two failures: falls back to unclear (reader_error), logs the reason, never the reply text", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("rate limited", { status: 429 })));
  const out = await readReply(input);
  expect(out.reading).toMatchObject({ attendance: "unclear", evidence: "reader_error" });
  expect(log).toHaveBeenCalledTimes(2);
  expect(String(log.mock.calls[0][0])).toContain("openrouter 429");
  expect(log.mock.calls.flat().join(" ")).not.toContain("vegan");
});
