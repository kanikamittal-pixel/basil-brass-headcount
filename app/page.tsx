"use client";
/** Upload page: the host uploads the guest-list spreadsheet to start an event. Same look as the dashboard. */
import { useState } from "react";
import { C, card, Eyebrow, h2, Hero, Shell, button } from "./dashboard/ui";

type Res = { ok: boolean; errors: string[]; warnings: string[]; eventId?: string; showOnPage?: boolean; message?: string };

const field = { width: "100%", minHeight: 46, padding: "10px 12px", border: `1px solid ${C.line}`, borderRadius: 8, font: "inherit", fontSize: 15, background: "#fff", boxSizing: "border-box" as const };
const STEPS: [string, string, string][] = [
  ["Download the template", "An Excel file with two sheets: Guests and Event.", C.teal],
  ["Fill in your guests and event", "Name, email and VIP for each guest; venue capacity, your email, the reminder gap and the RSVP window (up to 120 minutes).", C.yellow],
  ["Upload it here", "Invitations go out from your Gmail within a minute. Replies come back to your inbox and are read for you.", C.green],
];

export default function Home() {
  const [res, setRes] = useState<Res | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await fetch("/api/upload", { method: "POST", body: new FormData(e.currentTarget) });
      setRes(await r.json());
    } catch {
      setRes({ ok: false, errors: ["Upload failed. Please try again."], warnings: [] });
    }
    setBusy(false);
  }

  const form = (
    <section aria-labelledby="up-h" style={card}>
      <h2 id="up-h" style={{ ...h2, marginBottom: 4 }}>Upload guest list</h2>
      <p style={{ margin: "0 0 18px", fontSize: 14, color: C.muted }}>Excel file (.xlsx), up to 2 MB.</p>
      <form onSubmit={submit} style={{ display: "grid", gap: 16 }}>
        <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 600 }}>Host passcode
          <input name="passcode" type="password" required autoComplete="current-password" style={field} />
        </label>
        <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 600 }}>Guest list file
          <input name="file" type="file" accept=".xlsx,.xls" required style={{ ...field, padding: 10 }} />
        </label>
        <button disabled={busy} style={{ ...button(true), justifyContent: "center", cursor: busy ? "wait" : "pointer", font: "inherit", fontWeight: 600 }}>{busy ? "Uploading…" : "Upload and start the event"}</button>
      </form>
      {res && (
        <div role="status" style={{ marginTop: 18, padding: 14, borderRadius: 10, background: res.ok ? C.brandSoft : "#FDECEA", fontSize: 14 }}>
          {res.ok && <p style={{ margin: 0, fontWeight: 600, color: C.brandDark }}>Event created. <a href={`/dashboard?event=${res.eventId}#guests`}>Open it on the dashboard</a> · <a href={`/events/${res.eventId}`}>event page</a></p>}
          {!res.ok && res.message && <p style={{ margin: 0, fontWeight: 600, color: "#9B2C1F" }}>{res.message}</p>}
          {!res.ok && !res.showOnPage && res.errors.length > 0 && <p style={{ margin: "4px 0 0" }}>The host has been emailed the problems below.</p>}
          {res.errors.length > 0 && <ul style={{ margin: "8px 0 0", paddingLeft: 20, color: "#9B2C1F" }}>{res.errors.map((x, i) => <li key={i}>{x}</li>)}</ul>}
          {res.warnings.length > 0 && <ul style={{ margin: "8px 0 0", paddingLeft: 20, color: "#7A5200" }}>{res.warnings.map((x, i) => <li key={i}>{x}</li>)}</ul>}
        </div>
      )}
    </section>
  );

  return (
    <Shell tab="upload">
      <Hero
        eyebrow="New event" before="Start an event with" accent="one" after="spreadsheet"
        sub={<>Upload your guest list and the app takes it from there: invitations, reminders, reading every reply, one follow-up when a reply is unclear, and your final headcount when the window closes. <a href="/BasilBrass_Input_Template.xlsx" download>Download the template (.xlsx)</a></>}
        aside={form}
      />
      <Eyebrow>How it works</Eyebrow>
      <section aria-label="How it works" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16, marginTop: 8 }}>
        {STEPS.map(([title, text, color], i) => (
          <div key={title} style={card}>
            <span aria-hidden="true" style={{ display: "inline-grid", placeItems: "center", width: 36, height: 36, borderRadius: 99, background: color, fontWeight: 800, color: C.ink, marginBottom: 12 }}>{i + 1}</span>
            <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>{title}</h3>
            <p style={{ margin: 0, fontSize: 14, color: C.body }}>{text}</p>
          </div>
        ))}
      </section>
    </Shell>
  );
}
