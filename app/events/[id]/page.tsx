/** Event status page for the host (opened by the event's random link): guests, emails sent (with their text), replies received with what the AI read from each. Dashboard look. */
import { getDeps } from "@/lib/deps";
import { isEventId } from "@/lib/ids";
import { eventRow, STATE_LABEL } from "@/lib/dashboard/summary";
import type { Guest, Message, StoredReading } from "@/lib/types";
import { cleanReply } from "@/lib/reader/clean";
import { Bars, C, card, Eyebrow, h2, Hero, pill, Shell, Stat, time, button } from "@/app/dashboard/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Event · Basil & Brass Headcount" };

const KIND: Record<Message["kind"], string> = {
  invite: "Invitation", reminder: "Reminder", clarification: "Clarification", confirmation: "Confirmation", waitlist: "Waitlist", final: "Final headcount",
  escalation: "Escalation", file_error: "File problem", unmatched_notice: "Unmatched reply", send_failure: "Delivery problem",
  reply: "Reply", auto_reply: "Auto-reply",
};
const statePill = (s: Guest["state"]) =>
  s === "YES" ? pill(C.brandSoft, C.brandDark) : s === "NO" ? pill(C.soft, C.body) : s === "OPT_OUT" ? pill("#FBE9D9", "#8A3B12")
    : s === "UNCLEAR" || s === "CLARIFY_SENT" ? pill("#FFF1CC", "#6B4A00") : pill("#E8F4F6", "#1F5560");
const pre: React.CSSProperties = { whiteSpace: "pre-wrap", fontFamily: "inherit", fontSize: 13, margin: "8px 0 0", color: C.body, overflowWrap: "anywhere" };
const ATT: Record<string, [string, string, string]> = {
  yes: ["Coming", "#E3F6E8", "#1F6B33"], no: ["Not coming", "#FDECEA", "#9B2C1F"], unclear: ["Unclear", "#FFF1CC", "#6B4A00"],
};

/** What the AI read from one reply: attendance, party size, dietary needs, the phrase it based that on, and whether the host flagged it. */
function ReadingCell({ rd, open }: { rd?: StoredReading; open: boolean }) {
  if (!rd) return <span style={pill(C.soft, C.body)}>{open ? "Waiting to be read" : "Not read"}</span>;
  const r = rd.reading;
  if (r.evidence === "reader_error") return <span style={pill("#FDECEA", "#9B2C1F")}>Reader failed, will retry</span>;
  const [label, bg, fg] = ATT[r.attendance] ?? ATT.unclear;
  const diet = [...r.dietary, ...r.plus_one_dietary.map((d) => `guest: ${d}`)].map((d) => d.replace(/_/g, " "));
  return (
    <div style={{ display: "grid", gap: 4, fontSize: 13 }}>
      <div><span style={pill(bg, fg)}>{label}</span>{rd.host_marked_wrong && <span style={{ ...pill("#FDECEA", "#9B2C1F"), marginLeft: 6 }}>Marked as misread</span>}</div>
      {r.attendance === "yes" && <div>Party: <strong>{1 + r.plus_ones}</strong> {r.plus_ones ? `(guest + ${r.plus_ones})` : "(just the guest)"}</div>}
      <div>Dietary: {diet.length ? diet.join(", ") : "none"}</div>
      {r.opt_out && <div>Asked to stop emails</div>}
      <div style={{ color: C.muted }}>Based on: “{r.evidence}”</div>
      <div style={{ color: C.muted, fontSize: 12 }}>Confidence {Math.round(r.confidence * 100)}% · {rd.model}</div>
    </div>
  );
}

const statusPill = (s: Message["status"]) =>
  s === "sent" ? pill(C.brandSoft, C.brandDark) : s === "failed" ? pill("#FDECEA", "#9B2C1F") : pill(C.soft, C.body);
const th = { padding: "12px 16px", fontWeight: 600 } as const;
const td = { padding: "14px 16px" } as const;
const headRow = { textAlign: "left", color: C.muted, fontSize: 12, textTransform: "uppercase", letterSpacing: "0.04em" } as const;

function Table({ head, children, minWidth }: { head: string[]; children: React.ReactNode; minWidth: number }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", minWidth, borderCollapse: "collapse", fontSize: 14 }}>
        <thead><tr style={headRow}>{head.map((h) => <th key={h} scope="col" style={th}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
function Section({ id, eyebrow, title, children, note }: { id: string; eyebrow: string; title: string; children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <section aria-labelledby={id} style={{ ...card, padding: 0, marginTop: 24 }}>
      <div style={{ padding: "20px 22px 14px", borderBottom: `1px solid ${C.soft}` }}><Eyebrow>{eyebrow}</Eyebrow><h2 id={id} style={h2}>{title}</h2></div>
      {children}
      {note && <p style={{ margin: 0, padding: "12px 22px", fontSize: 13, color: C.muted, borderTop: `1px solid ${C.soft}` }}>{note}</p>}
    </section>
  );
}

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { store, clock } = await getDeps();
  // Only the event's random id (the link the host gets after upload) opens this page. The event code (EV-01) is in every
  // guest email subject, so looking events up by code would let a guest see the whole guest list.
  const event = isEventId(id) ? await store.getEvent(id) : null;
  if (!event) {
    return (
      <Shell tab="events">
        <Hero eyebrow="Event" before="Event" accent="not found" sub={<>This link doesn&apos;t match an event. Open your events from the <a href="/dashboard">dashboard</a>.</>} />
      </Shell>
    );
  }
  const [guests, messages, results, readings] = await Promise.all([store.listGuests(event.id), store.listMessages({ eventId: event.id }), store.listFinalResults(event.id), store.listReadings({ eventId: event.id })]);
  // Latest reading per reply (a reply can be read more than once if the reader failed first).
  const readingOf = new Map<string, StoredReading>();
  for (const rd of [...readings].sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at))) readingOf.set(rd.message_id, rd);
  const byGuest = new Map(results.map((r) => [r.guest_id, r]));
  const outbound = messages.filter((m) => m.direction === "out");
  const inbound = messages.filter((m) => m.direction === "in");
  const row = eventRow(event, guests, results);
  const mins = Math.max(0, Math.round((+event.closes_at - +clock.now()) / 60000));
  const name = new Map(guests.map((g) => [g.id, `${g.name} (${g.guest_code})`]));

  return (
    <Shell tab="events">
      <Hero
        eyebrow={`Event · ${event.event_code}`} before={event.name} accent={row.open ? "is open" : "is closed"}
        sub={<>
          {row.open ? `RSVP window closes in ${mins} min (${time(event.closes_at)}).` : `RSVP window closed ${time(event.closed_at!)}.`} Venue capacity {event.venue_capacity}, reminders every {event.reminder_gap_minutes} min.
          <span style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 16 }}>
            <a href={`/dashboard?event=${event.id}#guests`} style={button(true)}>Open on the dashboard</a>
            <a href={`/events/${event.id}/actuals`} style={button(false)}>Enter actual attendance</a>
          </span>
        </>}
        aside={<Bars title={`Replies · ${event.event_code}`} items={[
          { label: "Coming", value: row.coming, color: C.green },
          { label: "Not coming", value: row.notComing, color: C.coral },
          { label: "Unclear", value: row.unclear, color: C.yellow },
          { label: "No reply", value: row.noReply, color: C.teal },
        ]} caption={`${row.replied} of ${row.guests} guests replied.`} />}
      />

      <Eyebrow>At a glance</Eyebrow>
      <section aria-label="Summary" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, marginTop: 8 }}>
        <Stat label="Guests" value={String(row.guests)} sub={`${guests.filter((g) => g.vip).length} VIP`} color={C.teal} />
        <Stat label="Replied" value={`${row.replied} / ${row.guests}`} sub={`${row.coming} coming · ${row.notComing} not`} color={C.green} />
        <Stat label="Seats" value={`${row.seats} / ${row.capacity}`} sub="guests + plus-ones" color={C.yellow} />
        <Stat label="Emails" value={String(outbound.length)} sub={`${outbound.filter((m) => m.status === "failed").length} failed attempts · ${inbound.length} received`} color={C.coral} />
      </section>

      <Section id="g-h" eyebrow="Guest list" title={`Guests (${guests.length})`} note={row.open ? undefined : "Final status and seats are the allocation sent in your final headcount email."}>
        <Table minWidth={820} head={["Guest", "Email", "Reply", "Plus-ones", "Reminders", "Final", "Seats"]}>
          {guests.map((g) => {
            const r = byGuest.get(g.id);
            return (
              <tr key={g.id} style={{ borderTop: `1px solid ${C.soft}`, verticalAlign: "top" }}>
                <td style={td}><div style={{ fontWeight: 600 }}>{g.name} {g.vip && <span style={{ ...pill(C.ink, "#fff"), fontSize: 11, padding: "1px 7px" }}>VIP</span>}</div><div style={{ fontSize: 13, color: C.muted }}>{g.guest_code}</div></td>
                <td style={{ ...td, overflowWrap: "anywhere", color: C.body }}>{g.email}</td>
                <td style={td}><span style={statePill(g.state)}>{STATE_LABEL[g.state]}</span>{g.do_not_contact && <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>Do not contact</div>}</td>
                <td style={{ ...td, fontVariantNumeric: "tabular-nums" }}>{g.plus_ones}</td>
                <td style={{ ...td, fontVariantNumeric: "tabular-nums" }}>{g.reminders_sent}</td>
                <td style={td}>{r?.status ?? "—"}</td>
                <td style={{ ...td, fontVariantNumeric: "tabular-nums" }}>{r?.party_size ?? "—"}</td>
              </tr>
            );
          })}
        </Table>
      </Section>

      <Section id="o-h" eyebrow="Sent" title={`Emails sent (${outbound.length})`}>
        {outbound.length === 0 ? <p style={{ padding: "0 22px", color: C.body }}>Nothing sent yet. Invitations go out within a minute of upload.</p> : (
          <Table minWidth={820} head={["When", "Email", "To", "Subject", "Status"]}>
            {outbound.map((m) => (
              <tr key={m.id} style={{ borderTop: `1px solid ${C.soft}`, verticalAlign: "top" }}>
                <td style={{ ...td, whiteSpace: "nowrap", color: C.body }}>{m.sent_at ? time(m.sent_at) : "—"}</td>
                <td style={{ ...td, fontWeight: 600 }}>{KIND[m.kind]}</td>
                <td style={{ ...td, overflowWrap: "anywhere", color: C.body }}>{m.to_email}</td>
                <td style={{ ...td, color: C.body }}>
                  <details><summary style={{ cursor: "pointer" }}>{m.subject}</summary><pre style={pre}>{m.body}</pre></details>
                </td>
                <td style={td}><span style={statusPill(m.status)}>{m.status}</span></td>
              </tr>
            ))}
          </Table>
        )}
      </Section>

      <Section id="i-h" eyebrow="Received" title={`Replies received (${inbound.length})`}>
        {inbound.length === 0 ? <p style={{ padding: "0 22px", color: C.body }}>No replies yet. Guests reply to your Gmail; the app picks replies up every minute.</p> : (
          <Table minWidth={980} head={["When", "From guest", "What they wrote", "What the AI read"]}>
            {inbound.map((m) => (
              <tr key={m.id} style={{ borderTop: `1px solid ${C.soft}`, verticalAlign: "top" }}>
                <td style={{ ...td, whiteSpace: "nowrap", color: C.body }}>{m.sent_at ? time(m.sent_at) : "—"}</td>
                <td style={{ ...td, fontWeight: 600 }}>{m.guest_id ? name.get(m.guest_id) : "Unknown sender"}</td>
                <td style={{ ...td, color: C.body, maxWidth: 380 }}>
                  <pre style={{ ...pre, margin: 0 }}>{cleanReply(m.body) || "(empty)"}</pre>
                  <details style={{ marginTop: 6, fontSize: 12 }}><summary style={{ cursor: "pointer", color: C.muted }}>Full email</summary><pre style={pre}>{m.body}</pre></details>
                </td>
                <td style={td}>
                  {m.kind === "auto_reply" ? <span style={pill(C.soft, C.body)}>Auto-reply, ignored</span>
                    : m.late ? <span style={pill("#FFF1CC", "#6B4A00")}>Late, not counted</span>
                    : !m.matched ? <span style={pill("#FDECEA", "#9B2C1F")}>Unmatched</span>
                    : <ReadingCell rd={readingOf.get(m.id)} open={row.open} />}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Section>
    </Shell>
  );
}
