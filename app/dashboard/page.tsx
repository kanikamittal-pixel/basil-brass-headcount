import { getDeps } from "@/lib/deps";
import { asGuestFilter, attentionItems, lateRepliers, eventRow, filterCounts, GUEST_FILTERS, guestRows, type Attention } from "@/lib/dashboard/summary";
import { isEventId } from "@/lib/ids";
import { allocationMode } from "@/lib/allocate/allocate";
import { finalPreview } from "@/lib/dashboard/finalPreview";
import { MisreadButton } from "./MisreadButton";
import { AutoRefresh } from "./AutoRefresh";
import { Conversations } from "@/app/events/[id]/Conversations";
import { Bars, C, card, Eyebrow, h2, Hero, pct, pill, Shell, Stat, time } from "./ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard · Basil & Brass Headcount" };

const ATT: Record<Attention["kind"], { label: string; bg: string; fg: string }> = {
  escalation: { label: "Escalation", bg: "#FBE9D9", fg: "#8A3B12" },
  delivery: { label: "Email not delivered", bg: "#FFF1CC", fg: "#6B4A00" },
  unmatched: { label: "Unmatched reply", bg: "#E6EEF6", fg: "#2B5C8A" },
};

const chip = (on: boolean): React.CSSProperties => ({
  display: "inline-flex", alignItems: "center", gap: 6, minHeight: 40, padding: "0 14px", borderRadius: 99, fontSize: 14, fontWeight: 600, textDecoration: "none",
  border: `1px solid ${on ? C.brand : C.line}`, background: on ? C.brand : "#fff", color: on ? "#fff" : C.ink,
});

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ event?: string; show?: string; guest?: string }> }) {
  const sp = await searchParams;
  const { store, clock } = await getDeps();
  const events = (await store.listEvents()).sort((a, b) => +b.created_at - +a.created_at);
  const data = await Promise.all(events.map(async (e) => {
    const [guests, messages, results] = await Promise.all([store.listGuests(e.id), store.listMessages({ eventId: e.id }), store.listFinalResults(e.id)]);
    return { row: eventRow(e, guests, results), attention: attentionItems(e, messages) };
  }));
  const rows = data.map((d) => d.row);
  const attention = data.flatMap((d) => d.attention);
  const open = rows.filter((r) => r.open);
  const invited = open.reduce((n, r) => n + r.guests, 0);
  const replied = open.reduce((n, r) => n + r.replied, 0);
  const now = +clock.now();
  const selected = sp.event && isEventId(sp.event) ? events.find((e) => e.id === sp.event) ?? null : null;
  const filter = asGuestFilter(sp.show);
  const selGuests = selected ? await store.listGuests(selected.id) : [];
  const selReadings = selected ? await store.listReadings({ eventId: selected.id }) : [];
  const selMessages = selected ? await store.listMessages({ eventId: selected.id }) : [];
  const selRows = selected ? guestRows(selGuests, selReadings, filter, lateRepliers(selGuests, selMessages)) : [];
  const preview = selected
    ? finalPreview(selected, selGuests, await store.listFinalResults(selected.id), await store.listMessages({ eventId: selected.id }), allocationMode())
    : null;
  const counts = filterCounts(selGuests);

  const featured = (selected ? rows.find((r) => r.id === selected.id) : rows[0]) ?? null;
  const stats: [string, string, string][] = [
    ["Open right now", `${open.length} event${open.length === 1 ? "" : "s"}`, `${invited} guests invited`],
    ["Replies so far", `${pct(replied, invited)}%`, `${replied} of ${invited} guests, open events`],
    ["Seats confirmed", `${open.reduce((n, r) => n + r.seats, 0)} / ${open.reduce((n, r) => n + r.capacity, 0)}`, "guests + plus-ones, open events"],
    ["Needs your attention", String(attention.length), "escalations, delivery problems, unknown replies"],
  ];

  return (
    <Shell tab="events">
      {rows.some((r) => r.open) && <AutoRefresh />}
      <Hero
        eyebrow="Host dashboard" before="Every" accent="RSVP," after="read and counted for you"
        sub={<>Guests reply to your Gmail in their own words; the app reads each reply, follows up when one is unclear, and sends you the final headcount when the window closes. {rows.length} event{rows.length === 1 ? "" : "s"} so far.</>}
        aside={featured ? (
          <Bars
            title={`Replies · ${featured.name} (${featured.code})`}
            items={[
              { label: "Coming", value: featured.coming, color: C.green },
              { label: "Not coming", value: featured.notComing, color: C.coral },
              { label: "Unclear", value: featured.unclear, color: C.yellow },
              { label: "No reply", value: featured.noReply, color: C.teal },
            ]}
            caption={<>{featured.seats} of {featured.capacity} seats · {featured.open ? "open now" : `closed ${time(featured.closedAt!)}`} · <a href={`/dashboard?event=${featured.id}#guests`} style={{ color: C.brand }}>see guests</a> · <a href={`/dashboard?event=${featured.id}#emails`} style={{ color: C.brand }}>see emails</a></>}
          />
        ) : undefined}
      />

      <Eyebrow>At a glance</Eyebrow>
      <section aria-label="Summary" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, margin: "8px 0 36px" }}>
        {stats.map(([label, value, sub], i) => (
          <Stat key={label} label={label} value={value} sub={sub} color={[C.teal, C.green, C.yellow, C.coral][i]} warn={i === 3 && attention.length > 0} />
        ))}
      </section>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>
        <section aria-labelledby="ev-h" style={{ ...card, padding: 0, flex: "999 1 560px", minWidth: 0 }}>
          <div style={{ padding: "20px 22px 14px", borderBottom: `1px solid ${C.soft}` }}><Eyebrow>Your events</Eyebrow><h2 id="ev-h" style={h2}>All events</h2></div>
          {rows.length === 0 ? <p style={{ padding: "0 20px", color: C.body }}>No events yet. <a href="/">Upload a guest list</a> to start one.</p> : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", minWidth: 720, borderCollapse: "collapse", fontSize: 14 }}>
                <thead><tr style={{ textAlign: "left", color: C.muted, fontSize: 12, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                  {["Event", "Status", "Replies", "Seats", "Breakdown"].map((h) => <th key={h} scope="col" style={{ padding: "12px 16px", fontWeight: 600 }}>{h}</th>)}
                </tr></thead>
                <tbody>
                  {rows.map((r) => {
                    const mins = Math.max(0, Math.round((+r.closesAt - now) / 60000));
                    return (
                      <tr key={r.id} style={{ borderTop: `1px solid ${C.soft}`, verticalAlign: "top" }}>
                        <td style={{ padding: "14px 16px" }}>
                          <a href={`/dashboard?event=${r.id}#guests`} aria-current={selected?.id === r.id ? "true" : undefined} style={{ fontWeight: 600, color: C.ink }}>{r.name}</a>
                          <div style={{ fontSize: 13, color: C.muted }}>{r.code} · {r.guests} guests · <a href={`/events/${r.id}`}>event page</a></div>
                        </td>
                        <td style={{ padding: "14px 16px" }}>
                          <span style={r.open ? pill(C.brandSoft, "#1F4238") : pill(C.soft, C.body)}>{r.open ? "Open" : "Closed"}</span>
                          <div style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>{r.open ? `Closes in ${mins} min` : `Closed ${time(r.closedAt!)}`}</div>
                        </td>
                        <td style={{ padding: "14px 16px", minWidth: 140 }}>
                          <div style={{ fontSize: 13 }}>{r.replied} of {r.guests} ({pct(r.replied, r.guests)}%)</div>
                          <div aria-hidden="true" style={{ height: 6, background: C.soft, borderRadius: 99, marginTop: 6 }}><div style={{ height: 6, borderRadius: 99, background: C.teal, width: `${pct(r.replied, r.guests)}%` }} /></div>
                        </td>
                        <td style={{ padding: "14px 16px", fontVariantNumeric: "tabular-nums" }}><b>{r.seats}</b><span style={{ color: C.muted }}> / {r.capacity}</span></td>
                        <td style={{ padding: "14px 16px", fontSize: 13, color: C.body }}>{r.coming} coming · {r.notComing} not · {r.unclear} unclear · {r.noReply} no reply</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside aria-labelledby="att-h" style={{ flex: "1 1 320px", minWidth: 0, display: "grid", gap: 12 }}>
          <div><Eyebrow>To do</Eyebrow><h2 id="att-h" style={h2}>Needs your attention</h2></div>
          {attention.length === 0 && <p style={{ ...card, margin: 0, color: C.body }}>Nothing right now.</p>}
          {attention.map((a, i) => (
            <article key={i} style={card}>
              <div style={{ ...pill(ATT[a.kind].bg, ATT[a.kind].fg), marginBottom: 6 }}>{ATT[a.kind].label} · {a.code}</div>
              <div style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{a.title}</div>
              <p style={{ margin: "4px 0 0", fontSize: 14, color: C.body }}>{a.detail} <a href={`/events/${a.eventId}`}>Open event</a></p>
            </article>
          ))}
        </aside>
      </div>

      {selected && (
        <section id="guests" aria-labelledby="g-h" style={{ ...card, padding: 0, marginTop: 24 }}>
          <div style={{ padding: "18px 20px", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, borderBottom: `1px solid ${C.soft}` }}>
            <div><Eyebrow>Guest list</Eyebrow><h2 id="g-h" style={h2}>Guests · {selected.name} <span style={{ color: C.muted, fontWeight: 400, fontSize: 15 }}>{selected.event_code}</span></h2></div>
            <nav aria-label="Filter guests" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {GUEST_FILTERS.map((f) => {
                const on = f.id === filter;
                return (
                  <a key={f.id} href={`/dashboard?event=${selected.id}&show=${f.id}#guests`} aria-current={on ? "true" : undefined}
                    style={{ minHeight: 36, display: "inline-flex", alignItems: "center", padding: "0 14px", borderRadius: 99, fontSize: 13, fontWeight: 600, textDecoration: "none", border: `1px solid ${on ? C.brand : "#D9D5CB"}`, background: on ? C.brand : "#fff", color: on ? "#fff" : C.body }}>
                    {f.label} {counts[f.id]}
                  </a>
                );
              })}
              <a href="/dashboard" style={{ minHeight: 36, display: "inline-flex", alignItems: "center", padding: "0 8px", fontSize: 13 }}>Close</a>
            </nav>
          </div>
          {selRows.length === 0 ? <p style={{ padding: "0 20px", color: C.body }}>No guests in this group.</p> : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", minWidth: 820, borderCollapse: "collapse", fontSize: 14 }}>
                <thead><tr style={{ textAlign: "left", color: C.muted, fontSize: 12, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                  {["Guest", "Reply", "Party", "Dietary", "Reminders", "What the reader understood"].map((h) => <th key={h} scope="col" style={{ padding: "12px 16px", fontWeight: 600 }}>{h}</th>)}
                </tr></thead>
                <tbody>
                  {selRows.map((g) => (
                    <tr key={g.id} style={{ borderTop: `1px solid ${C.soft}`, verticalAlign: "top" }}>
                      <td style={{ padding: "14px 16px" }}>
                        <div style={{ fontWeight: 600 }}>{g.name} {g.vip && <span style={{ ...pill(C.ink, "#fff"), fontSize: 11, padding: "1px 7px" }}>VIP</span>}</div>
                        <div style={{ fontSize: 13, color: C.muted }}>{g.code}</div>
                      </td>
                      <td style={{ padding: "14px 16px" }}><span style={g.state === "YES" ? pill(C.brandSoft, "#1F4238") : g.state === "OPT_OUT" ? pill("#FBE9D9", "#8A3B12") : g.state === "UNCLEAR" || g.state === "CLARIFY_SENT" ? pill("#FFF1CC", "#6B4A00") : (g.repliedLate ? pill("#FFF1CC", "#6B4A00") : pill(C.soft, C.body))}>{g.stateLabel}</span></td>
                      <td style={{ padding: "14px 16px", fontVariantNumeric: "tabular-nums" }}>{g.party}</td>
                      <td style={{ padding: "14px 16px" }}>{g.dietary}</td>
                      <td style={{ padding: "14px 16px", fontVariantNumeric: "tabular-nums" }}>{g.reminders}</td>
                      <td style={{ padding: "14px 16px", maxWidth: 340 }}>
                        {g.readingId ? (<>
                          <div style={{ fontSize: 13, color: C.body, fontStyle: "italic", overflowWrap: "anywhere" }}>{g.evidence ? `“${g.evidence}”` : "Reply read"}</div>
                          <MisreadButton readingId={g.readingId} marked={g.markedWrong} />
                        </>) : <span style={{ fontSize: 13, color: C.muted }}>{g.repliedLate ? "Reply arrived after the window closed, so it was not counted" : "No reply yet"}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p style={{ margin: 0, padding: "12px 20px", fontSize: 13, color: C.muted, borderTop: `1px solid ${C.soft}` }}>Misreads you mark are used by <a href="/dashboard/rules">Rules &amp; learning → Find misreads</a> to suggest better reading rules.</p>
        </section>
      )}
      <section id="emails" aria-labelledby="em-h" style={{ ...card, padding: 0, marginTop: 24 }}>
        <div style={{ padding: "20px 22px 0" }}>
          <Eyebrow>Read emails</Eyebrow>
          <h2 id="em-h" style={h2}>Read emails by event and guest</h2>
          <p style={{ margin: "6px 0 0", fontSize: 14, color: C.body }}>Pick an event, then a guest, to read every email in full: what we sent (teal) and what they replied (white), with what the AI read from each reply.</p>
          <nav aria-label="Pick an event" style={{ marginTop: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>1 · Event</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {events.map((e) => {
                const on = selected?.id === e.id;
                return <a key={e.id} href={`/dashboard?event=${e.id}#emails`} aria-current={on ? "true" : undefined} style={chip(on)}>{e.name} <span style={{ opacity: 0.75 }}>{e.event_code}</span></a>;
              })}
            </div>
          </nav>
          {selected && (
            <nav aria-label="Pick a guest" style={{ marginTop: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>2 · Guest</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {[{ code: "", label: "All guests", n: selMessages.length },
                  ...selGuests.map((g) => ({ code: g.guest_code, label: g.name, n: selMessages.filter((m) => m.guest_id === g.id).length })),
                  { code: "host", label: "To you (host)", n: selMessages.filter((m) => !m.guest_id).length }]
                  .map((o) => {
                    const on = (sp.guest ?? "") === o.code;
                    return <a key={o.code || "all"} href={`/dashboard?event=${selected.id}${o.code ? `&guest=${encodeURIComponent(o.code)}` : ""}#emails`} aria-current={on ? "true" : undefined} style={chip(on)}>{o.label}{o.code && o.code !== "host" ? ` (${o.code})` : ""} · {o.n} email{o.n === 1 ? "" : "s"}</a>;
                  })}
              </div>
            </nav>
          )}
        </div>
        {!selected ? <p style={{ padding: "16px 22px 22px", margin: 0, color: C.body }}>Pick an event above to read its emails.</p> : (() => {
          const g = sp.guest ? selGuests.find((x) => x.guest_code === sp.guest) : undefined;
          const guests = sp.guest === "host" ? [] : g ? [g] : selGuests;
          const messages = sp.guest === "host" ? selMessages.filter((m) => !m.guest_id) : g ? selMessages.filter((m) => m.guest_id === g.id) : selMessages;
          return messages.length
            ? <Conversations guests={guests} messages={messages} readings={selReadings} open={!selected.closed_at} />
            : <p style={{ padding: "16px 22px 22px", margin: 0, color: C.body }}>No emails here yet.</p>;
        })()}
      </section>
      {selected && preview && (
        <section aria-labelledby="fin-h" style={{ ...card, marginTop: 24 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 8 }}>
            <div><Eyebrow>Sent to you at close</Eyebrow><h2 id="fin-h" style={h2}>Final headcount email</h2></div>
            <span style={preview.mode === "sent" ? pill(C.brandSoft, "#1F4238") : preview.mode === "not_sent_yet" ? pill("#FFF1CC", "#6B4A00") : pill(C.soft, C.body)}>
              {preview.mode === "sent" ? `Sent ${time(preview.sentAt!)}` : preview.mode === "not_sent_yet" ? "Window closed, email not delivered yet (retrying)" : "Preview: if the window closed now"}
            </span>
          </div>
          <p style={{ margin: "4px 0 12px", fontSize: 13, color: C.muted }}>
            {preview.mode === "preview" ? `Goes to you when the RSVP window closes. Seats are allocated from the replies so far, exactly as at close; guests who haven't replied count as NO_REPLY.` : `Exactly what was ${preview.mode === "sent" ? "sent to" : "prepared for"} you.`}
          </p>
          <div style={{ background: C.bg, border: `1px solid ${C.line}`, borderRadius: 10, padding: 16 }}>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>{preview.subject}</div>
            <pre style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 13, lineHeight: 1.6 }}>{preview.body}</pre>
          </div>
        </section>
      )}
    </Shell>
  );
}
