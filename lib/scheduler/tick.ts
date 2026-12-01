import { CLOSE_EMAIL_RETRY_MS, closeEvent, needsCloseRetry, sendCloseEmails } from "../close/closeEvent";
import { alertHostOfFailures } from "../email/failureAlert";
import { sendToGuest, type SendDeps } from "../email/send";
import { cleanReply } from "../reader/clean";
import * as T from "../email/templates";
import { canEmail } from "../rules/contact";
import type { Event, Guest } from "../types";

export interface TickResult { invites: number; reminders: number; closed: number }

/** Sends one guest's invitation if it is due. "duplicate" = another run already claimed the key: repair the state, don't resend. */
async function inviteGuest(deps: SendDeps, ev: Event, g: Guest, now: Date): Promise<{ guest: Guest; sent: boolean }> {
  if (!canEmail(ev, g, "invite", now).ok) return { guest: g, sent: false };
  const r = await sendToGuest(deps, ev.id, g.id, "invite", `${g.id}:invite`, T.invite);
  if (!r.sent && r.reason !== "duplicate") return { guest: g, sent: false };
  return { guest: await deps.store.updateGuest(g.id, { state: "INVITED" }), sent: r.sent };
}

/**
 * Sends a new event's invitations straight away (called right after upload), so the host does not wait for the next
 * scheduler pass. Safe to run alongside the scheduler: the same idempotency keys mean nobody gets two invitations.
 */
export async function sendInvites(deps: SendDeps, eventId: string): Promise<number> {
  const ev = await deps.store.getEvent(eventId);
  if (!ev || ev.closed_at || deps.clock.now() >= ev.closes_at) return 0;
  let sent = 0;
  for (const g of await deps.store.listGuests(ev.id)) if ((await inviteGuest(deps, ev, g, deps.clock.now())).sent) sent++;
  return sent;
}

/** Idempotent scheduler pass (HR-3, HR-4, HR-12). Sends are guarded by canEmail + unique idempotency keys; state updates follow successful sends. */
export async function tick(deps: SendDeps): Promise<TickResult> {
  const out: TickResult = { invites: 0, reminders: 0, closed: 0 };
  for (const ev of await deps.store.listOpenEvents()) {
    const now = deps.clock.now();
    if (now < ev.closes_at) {
      for (const g0 of await deps.store.listGuests(ev.id)) {
        const inv = await inviteGuest(deps, ev, g0, now);
        const g = inv.guest;
        if (inv.sent) out.invites++;
        const n = g.reminders_sent + 1;
        if (g.state === "INVITED" && canEmail(ev, g, "reminder", deps.clock.now()).ok) {
          const r = await sendToGuest(deps, ev.id, g.id, "reminder", `${g.id}:reminder:${n}`, T.reminder);
          if (r.sent || r.reason === "duplicate") {
            await deps.store.updateGuest(g.id, { reminders_sent: n });
            if (r.sent) out.reminders++;
          }
        }
        // Retry a clarification whose first send failed (it is normally sent straight away when the unclear reply arrives).
        if (g.state === "UNCLEAR" && canEmail(ev, g, "clarification", deps.clock.now()).ok) {
          const replies = (await deps.store.listMessages({ guestId: g.id, direction: "in" })).filter((m) => m.kind === "reply" && !m.late);
          const text = cleanReply(replies.sort((a, b) => +a.sent_at! - +b.sent_at!).at(-1)?.body ?? "");
          const r = await sendToGuest(deps, ev.id, g.id, "clarification", `${g.id}:clarification`, (e, gg) => T.clarification(e, gg, text));
          if (r.sent || r.reason === "duplicate") await deps.store.updateGuest(g.id, { clarification_sent: true, state: "CLARIFY_SENT" });
        }
        // Confirm a YES once (sent on the scheduler pass right after the reply is read; the key makes it one email per guest).
        if (g.state === "YES" && canEmail(ev, g, "confirmation", deps.clock.now()).ok) {
          await sendToGuest(deps, ev.id, g.id, "confirmation", `${g.id}:confirmation`, T.confirmation);
        }
      }
    }
    if (deps.clock.now() >= ev.closes_at && (await closeEvent(deps, ev.id)).closed) out.closed++;
  }
  for (const ev of await deps.store.listEvents()) {
    if (ev.closed_at && +deps.clock.now() - +ev.closed_at > CLOSE_EMAIL_RETRY_MS) continue;
    // Retry close emails (final headcount, waitlist, escalations) that failed during a provider outage at close.
    if (ev.closed_at && (await needsCloseRetry(deps, ev.id, ev.closed_at))) await sendCloseEmails(deps, ev.id);
    // Emails still undelivered after a retry: tell the host (at most once an hour per event).
    await alertHostOfFailures(deps, (await deps.store.getEvent(ev.id))!);
  }
  return out;
}
