/** One job: show every email sent to and received from each guest of one event, in full and in order, with what the AI read from each reply. */
import type { CSSProperties } from "react";
import { cleanReply } from "@/lib/reader/clean";
import type { Guest, Message, StoredReading } from "@/lib/types";
import { C, pill, time } from "@/app/dashboard/ui";

export const KIND: Record<Message["kind"], string> = {
  invite: "Invitation", reminder: "Reminder", clarification: "Clarification", confirmation: "Confirmation", waitlist: "Waitlist", final: "Final headcount",
  escalation: "Escalation", file_error: "File problem", unmatched_notice: "Unmatched reply", send_failure: "Delivery problem",
  reply: "Reply", auto_reply: "Auto-reply",
};

export const statusPill = (s: Message["status"]) =>
  s === "sent" ? pill(C.brandSoft, C.brandDark) : s === "failed" ? pill("#FDECEA", "#9B2C1F") : pill(C.soft, C.body);
export const pre: CSSProperties = { whiteSpace: "pre-wrap", fontFamily: "inherit", fontSize: 13, margin: "8px 0 0", color: C.body, overflowWrap: "anywhere" };
const ATT: Record<string, [string, string, string]> = {
  yes: ["Coming", "#E3F6E8", "#1F6B33"], no: ["Not coming", "#FDECEA", "#9B2C1F"], unclear: ["Unclear", "#FFF1CC", "#6B4A00"],
};

/** What the AI read from one reply: attendance, party size, dietary needs, the phrase it based that on, and whether the host flagged it. */
export function ReadingCell({ rd, open }: { rd?: StoredReading; open: boolean }) {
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


export function Conversations({ guests, messages, readings, open }: { guests: Guest[]; messages: Message[]; readings: StoredReading[]; open: boolean }) {
  // Latest reading per reply (a reply can be read more than once if the reader failed first).
  const readingOf = new Map<string, StoredReading>();
  for (const rd of [...readings].sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at))) readingOf.set(rd.message_id, rd);
  const row = { open };
  return (
    <div style={{ display: "grid", gap: 18, padding: "16px 22px 22px" }}>
          {[...guests.map((g) => ({ key: g.id, title: `${g.name} (${g.guest_code})`, sub: g.email, msgs: messages.filter((m) => m.guest_id === g.id) })),
            { key: "host", title: "To you (host)", sub: "Final headcount, escalations and alerts", msgs: messages.filter((m) => !m.guest_id && m.direction === "out") },
            { key: "unmatched", title: "Replies we could not match to a guest", sub: "", msgs: messages.filter((m) => !m.guest_id && m.direction === "in") }]
            .filter((c) => c.msgs.length)
            .map((c) => (
              <article key={c.key} aria-label={c.title} style={{ border: `1px solid ${C.line}`, borderRadius: 12, padding: 16 }}>
                <h3 style={{ margin: 0, fontSize: 16 }}>{c.title}</h3>
                {c.sub && <div style={{ fontSize: 13, color: C.muted, overflowWrap: "anywhere" }}>{c.sub}</div>}
                <ol style={{ listStyle: "none", padding: 0, margin: "12px 0 0", display: "grid", gap: 10 }}>
                  {[...c.msgs].sort((a, b) => +(a.sent_at ?? 0) - +(b.sent_at ?? 0)).map((m) => {
                    const sent = m.direction === "out";
                    return (
                      <li key={m.id} style={{ maxWidth: 640, justifySelf: sent ? "start" : "end", width: "100%", background: sent ? C.brandSoft : "#fff", border: `1px solid ${sent ? "#BFE3DD" : C.line}`, borderRadius: 10, padding: "10px 14px" }}>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "baseline", fontSize: 12, color: C.muted }}>
                          <strong style={{ color: C.ink, fontSize: 13 }}>{sent ? `Sent · ${KIND[m.kind]}` : "Reply received"}</strong>
                          <span>{m.sent_at ? time(m.sent_at) : "not sent"}</span>
                          {sent && m.status !== "sent" && <span style={statusPill(m.status)}>{m.status}</span>}
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4 }}>{m.subject}</div>
                        <pre style={pre}>{sent ? m.body : cleanReply(m.body) || "(empty)"}</pre>
                        {!sent && (
                          <div style={{ marginTop: 10, paddingTop: 10, borderTop: `1px dashed ${C.line}` }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: C.brand, marginBottom: 4 }}>What the AI read</div>
                            {m.kind === "auto_reply" ? <span style={pill(C.soft, C.body)}>Auto-reply, ignored</span>
                              : m.late ? <span style={pill("#FFF1CC", "#6B4A00")}>Late, not counted</span>
                              : <ReadingCell rd={readingOf.get(m.id)} open={row.open} />}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </article>
            ))}
        </div>
  );
}
