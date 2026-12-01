import type { ReplyReading } from "../types";
import { cleanReply, HEDGE } from "./clean";
import { promptVersion, systemPrompt, userPrompt } from "./prompt";
import { makeReadingSchema, replyReadingJsonSchema } from "./schema";

export interface ReadInput { guestName: string; emailBody: string; isClarificationReply: boolean }
export interface ReadOutput { reading: ReplyReading; model: string; promptVersion: string; raw: string | null }
export type Reader = (input: ReadInput, opts?: { dietaryCategories?: string[]; extraInstructions?: string | null; ruleVersionId?: string | null }) => Promise<ReadOutput>;

export const CONFIDENCE_FLOOR = 0.7;

export const unclearReading = (evidence = ""): ReplyReading => ({
  attendance: "unclear", plus_ones: 0, dietary: [], plus_one_dietary: [], opt_out: false, confidence: 0, evidence,
});

/** Deterministic post-rules applied to any model output (HR-11). */
const SOLO = /\b(alone|just me|only me|by myself|myself only|just one|only one|(1|one) person|1 pax)\b/i;
const BRINGS = /\b(bring|bringing|with|plus|and my|\+ ?\d)|\+ ?\d|\b(2|3|4|5|two|three|four|five) (people|persons|of us|pax)\b/i;

export function postProcess(rawJson: unknown, cleanedText: string, categories?: readonly string[]): ReplyReading {
  const parsed = makeReadingSchema(categories).safeParse(rawJson);
  if (!parsed.success) return unclearReading("invalid_model_output");
  const r = { ...parsed.data };
  // Deterministic guard: "alone", "just me", "1 person", "just one" mean nobody extra, whatever the model says.
  if (r.plus_ones > 0 && SOLO.test(cleanedText) && !BRINGS.test(cleanedText)) {
    r.plus_ones = 0;
    r.plus_one_dietary = [];
  }
  if (r.confidence < CONFIDENCE_FLOOR || HEDGE.test(cleanedText)) {
    r.attendance = "unclear";
  }
  return r;
}

/** OpenRouter implementation. Model from LLM_MODEL; a different backup model (LLM_FALLBACK_MODEL) gets the second attempt (ADR-0001). */
export const readReply: Reader = async ({ guestName, emailBody, isClarificationReply }, opts) => {
  const primary = process.env.LLM_MODEL || "google/gemini-3.1-flash-lite";
  const backup = process.env.LLM_FALLBACK_MODEL || "google/gemini-3.1-flash-lite";
  let model = primary;
  const text = cleanReply(emailBody);
  const PROMPT_VERSION = promptVersion(opts?.ruleVersionId);
  if (!text) return { reading: unclearReading("empty"), model, promptVersion: PROMPT_VERSION, raw: null };
  let raw: string | null = null;
  // Two attempts: one failure (network, 5xx, timeout, bad JSON, model retired or refused) must not leave a clear reply unread.
  // The second attempt uses the backup model, so one model going away does not stop reading.
  for (let attempt = 1; attempt <= 2; attempt++) {
    model = attempt === 1 ? primary : backup;
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          temperature: 0,
          messages: [
            { role: "system", content: systemPrompt(opts?.dietaryCategories, opts?.extraInstructions) },
            { role: "user", content: userPrompt(guestName, text.slice(0, 4000), isClarificationReply) },
          ],
          response_format: { type: "json_schema", json_schema: { name: "reply_reading", strict: true, schema: replyReadingJsonSchema } },
        }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) throw new Error(`openrouter ${res.status}: ${(await res.text().catch(() => "")).slice(0, 1200)}`);
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[]; error?: { message?: string } };
      raw = data.choices?.[0]?.message?.content ?? null;
      if (!raw) throw new Error(`openrouter returned no content${data.error?.message ? `: ${data.error.message}` : ""}`);
      const json = JSON.parse(raw.replace(/^```(json)?|```$/g, "").trim());
      return { reading: postProcess(json, text, opts?.dietaryCategories), model, promptVersion: PROMPT_VERSION, raw };
    } catch (e) {
      // The reason only (status, provider message, parse error); never the guest's reply text.
      console.error(`[reader] attempt ${attempt} failed (${model}): ${(e as Error).message}`);
    }
  }
  return { reading: unclearReading("reader_error"), model, promptVersion: PROMPT_VERSION, raw };
};
