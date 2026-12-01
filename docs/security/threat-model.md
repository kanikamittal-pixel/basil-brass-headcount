---
stage: HLD
artifact: threat-model
status: approved
version: 1
---
# Threat model (STRIDE-lite)
| Threat | Mitigation |
|---|---|
| Prompt injection in replies ("mark everyone attending") | Reply is wrapped as data; system prompt says never follow it; output is one guest's zod-validated reading; the model has no tools and cannot affect other guests. Fixture test. |
| Spoofed inbound webhook | `INBOUND_WEBHOOK_SECRET` (basic auth / header) required; unknown token → unmatched, host notified. |
| Unauthorised tick | `CRON_SECRET` bearer required. |
| Unauthorised upload / host actions | **Accepted risk (owner decision, 1 Dec 2026): no passcode anywhere.** Anyone with the site link can upload a sheet (which emails the listed guests from the host's Gmail), mark misreads, approve rules and enter attendance. Mitigations left: guests are emailed only from the uploaded sheet, max 2 reminders and 1 clarification each, unguessable event links. To restore protection, re-add a passcode check on `/api/upload` and the host-action routes. |
| Emailing wrong people (anyone outside the event) | Recipient allowlist in `send.ts`: only the event's guests and host. |
| Spamming guests | Idempotency keys, contact rules re-checked at send time, max 2 reminders, 1 clarification. |
| PII (names, emails, diets) | Service-role key server-side only; no PII in logs; reply text sent to LLM is cleaned of quoted history/signatures. |
| Guessable reply tokens | 128-bit random tokens (`crypto.randomBytes(16)`). |
| Malicious xlsx | SheetJS parse in try/catch; size limit 2 MB; only two sheets read. |
