/** One job: re-read replies the AI reader failed on (it never applied them), oldest first, while the event is still open. */
import { readAndApply, READER_FAILED } from "./processReply";
import type { SendDeps } from "../email/send";
import type { Reader } from "../reader/readReply";

/** Gives up on a reply after this many failed readings (then it stays unread and is visible on the event page). */
export const MAX_READ_ATTEMPTS = 6;

export async function retryFailedReadings(deps: SendDeps & { reader: Reader }): Promise<number> {
  let reread = 0;
  const now = deps.clock.now();
  for (const event of await deps.store.listOpenEvents()) {
    if (now >= event.closes_at) continue;
    const readings = await deps.store.listReadings({ eventId: event.id });
    const replies = (await deps.store.listMessages({ eventId: event.id, direction: "in" }))
      .filter((m) => m.kind === "reply" && m.matched && !m.late && m.guest_id)
      .sort((a, b) => +a.sent_at! - +b.sent_at!);
    for (const msg of replies) {
      const mine = readings.filter((r) => r.message_id === msg.id);
      if (!mine.length || mine.some((r) => r.reading.evidence !== READER_FAILED) || mine.length >= MAX_READ_ATTEMPTS) continue;
      const guest = await deps.store.getGuest(msg.guest_id!);
      if (!guest) continue;
      const action = await readAndApply(deps, event, guest, msg);
      if (action === "reader_failed") break; // reader still down: try this event again next minute, keep the order
      reread++;
    }
  }
  return reread;
}
