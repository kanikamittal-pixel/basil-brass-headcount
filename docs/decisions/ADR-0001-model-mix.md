# ADR-0001: Different models per job
**Status:** accepted. **Context:** owner asked not to use one model for everything; cost matters (≈15 events × ~100 replies/month).
**Decision:** reply reader = cheap fast model (`LLM_MODEL`, Gemini Flash); misread finder = stronger reasoning model (`MISREAD_MODEL`); both via OpenRouter, both env-configured. Build work split Opus (design, safety-critical logic) / Sonnet (modules) / Haiku (fixtures, docs).
**Consequence:** reader accuracy is gated by the fixture test on whatever `LLM_MODEL` is set to; changing it requires re-running `npm run test:reader`.

## Update, 1 Dec 2026: reader model replaced

`google/gemini-2.5-flash` was retired on OpenRouter ("no provider serves this model anymore"); every live reply then came back as `reader_error` and was treated as unclear. The reader now uses `google/gemini-3.1-flash-lite` (cheap, strict JSON-schema output; Claude Haiku 5.5 was tried first but every endpoint was refused by the OpenRouter account's data-policy settings), set both as the code default and as `LLM_MODEL` on Vercel. The fixture accuracy in `docs/verification-report.md` was measured on the old model and should be re-run with `READER_LIVE=1` for the new one.

## Update, 1 Dec 2026 (later): Opus reads replies, with a backup

Owner decision: reading accuracy matters more than cost here (a misread confirmed "2 people" to a guest who said "1 person"). The reader now uses `anthropic/claude-opus-5.5` (about $0.007 per reply). The second attempt uses `LLM_FALLBACK_MODEL` (default `google/gemini-3.1-flash-lite`), so one model being retired or refused never leaves a reply unread. Note: the OpenRouter account's data-policy settings refused every Claude endpoint earlier today; they must allow Anthropic models or every reply falls through to the backup.

## Update, 1 Dec 2026 (latest): Google models only

The OpenRouter key belongs to another account whose guardrail blocks the Anthropic provider ("Model blocked by guardrail", "Provider not allowed by guardrail"), confirmed live for Haiku 5.5, Opus 5.5 and Sonnet 4.5. That guardrail is not ours to change. Reader and misread finder now use `google/gemini-4-neon`; the reader's backup stays `google/gemini-3.1-flash-lite`. If the key owner later allows Anthropic, set `LLM_MODEL=anthropic/claude-opus-5.5` on Vercel.
Correction, same day: `google/gemini-4-neon` is also "Model blocked by guardrail". The guardrail is a model allowlist; the only model confirmed allowed is `google/gemini-3.1-flash-lite`, now used for both the reader and the misread finder. It read every live test reply correctly (EV-T6). To use a stronger model, ask the key's owner to add it to the allowlist, then set `LLM_MODEL` on Vercel.
