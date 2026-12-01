/** After the event: the host enters who actually came; shows predicted vs actual and lets the host mark misread replies. Dashboard look. */
import { getDeps } from "@/lib/deps";
import { isEventId } from "@/lib/ids";
import { accuracyReport } from "@/lib/feedback/accuracy";
import { C, card, Eyebrow, h2, Hero, pill, Shell, Stat } from "@/app/dashboard/ui";
import { ActualsForm, MarkWrong } from "./ActualsForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Actual attendance · Basil & Brass Headcount" };

const th = { padding: "12px 16px", fontWeight: 600 } as const;
const td = { padding: "12px 16px" } as const;

export default async function ActualsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { store } = await getDeps();
  const event = isEventId(id) ? await store.getEvent(id) : null; // random id only, never the event code (see events/[id]/page.tsx)
  if (!event) return <Shell tab="events"><Hero eyebrow="Event" before="Event" accent="not found" sub={<>Open your events from the <a href="/dashboard">dashboard</a>.</>} /></Shell>;
  const [guests, finals, actuals, readings] = await Promise.all([
    store.listGuests(event.id), store.listFinalResults(event.id), store.listActuals(event.id), store.listReadings({ eventId: event.id }),
  ]);
  const rep = accuracyReport(finals, guests, actuals, readings);
  const code = new Map(guests.map((g) => [g.id, `${g.name} (${g.guest_code})`]));
  return (
    <Shell tab="events">
      <Hero
        eyebrow={`After the event · ${event.event_code}`} before="Who" accent="actually" after="came"
        sub={<>Enter attendance for {event.name}. It is compared with your final headcount on <a href="/dashboard/rules">Rules &amp; learning</a>, so you can see how accurate the headcount was. <a href={`/events/${event.id}`}>Back to the event</a></>}
        aside={<section aria-labelledby="f-h" style={card}><h2 id="f-h" style={{ ...h2, marginBottom: 12 }}>Enter attendance</h2>
          <ActualsForm eventId={event.id} guests={guests.map((g) => ({ id: g.id, label: `${g.name} (${g.guest_code})` }))} /></section>}
      />

      <Eyebrow>Accuracy</Eyebrow>
      <section aria-label="Accuracy" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, marginTop: 8 }}>
        <Stat label="Headcount (predicted)" value={String(rep.predictedTotal)} sub="from your final headcount email" color={C.teal} />
        <Stat label="Actually came" value={actuals.length ? String(rep.actualTotal) : "—"} sub={actuals.length ? "as you entered it" : "not entered yet"} color={C.green} />
        <Stat label="Off by" value={actuals.length ? String(rep.absError) : "—"} sub="people" color={C.yellow} />
        <Stat label="Misreads flagged" value={String(rep.misreads.length)} sub="replies marked as misread" color={C.coral} />
      </section>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start", marginTop: 24 }}>
        <section aria-labelledby="pg-h" style={{ ...card, padding: 0, flex: "1 1 420px", minWidth: 0 }}>
          <div style={{ padding: "20px 22px 14px", borderBottom: `1px solid ${C.soft}` }}><Eyebrow>Per guest</Eyebrow><h2 id="pg-h" style={h2}>Predicted vs actual</h2></div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", minWidth: 420, borderCollapse: "collapse", fontSize: 14 }}>
              <thead><tr style={{ textAlign: "left", color: C.muted, fontSize: 12, textTransform: "uppercase", letterSpacing: "0.04em" }}>{["Guest", "Predicted", "Actual", "Match"].map((h) => <th key={h} scope="col" style={th}>{h}</th>)}</tr></thead>
              <tbody>{rep.perGuest.map((p) => (
                <tr key={p.guest_code} style={{ borderTop: `1px solid ${C.soft}` }}>
                  <td style={{ ...td, fontWeight: 600 }}>{p.guest_code}</td>
                  <td style={{ ...td, fontVariantNumeric: "tabular-nums" }}>{p.predicted}</td>
                  <td style={{ ...td, fontVariantNumeric: "tabular-nums" }}>{p.actual ?? "—"}</td>
                  <td style={td}>{p.match === null ? "—" : <span style={p.match ? pill(C.brandSoft, C.brandDark) : pill("#FFF1CC", "#6B4A00")}>{p.match ? "yes" : "no"}</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="rd-h" style={{ ...card, padding: 0, flex: "1 1 420px", minWidth: 0 }}>
          <div style={{ padding: "20px 22px 14px", borderBottom: `1px solid ${C.soft}` }}><Eyebrow>Replies read</Eyebrow><h2 id="rd-h" style={h2}>What the reader understood</h2></div>
          {readings.length === 0 ? <p style={{ padding: "0 22px", color: C.body }}>No replies were read for this event.</p> : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {readings.map((r) => (
                <li key={r.id} style={{ borderTop: `1px solid ${C.soft}`, padding: "14px 22px" }}>
                  <div style={{ fontWeight: 600 }}>{code.get(r.guest_id)} · {r.reading.attendance}{r.reading.plus_ones ? ` +${r.reading.plus_ones}` : ""}</div>
                  <div style={{ fontSize: 13, color: C.body, fontStyle: "italic", margin: "2px 0 6px", overflowWrap: "anywhere" }}>&ldquo;{r.reading.evidence}&rdquo;</div>
                  {r.host_marked_wrong ? <span style={pill("#FBE9D9", "#8A3B12")}>Marked as misread</span> : <MarkWrong readingId={r.id} />}
                </li>
              ))}
            </ul>
          )}
          <p style={{ margin: 0, padding: "12px 22px", fontSize: 13, color: C.muted, borderTop: `1px solid ${C.soft}` }}>Misreads feed <a href="/dashboard/rules">Rules &amp; learning → Find misreads</a>.</p>
        </section>
      </div>
    </Shell>
  );
}
