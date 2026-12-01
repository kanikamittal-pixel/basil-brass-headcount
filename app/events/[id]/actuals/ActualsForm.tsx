"use client";
/** Attendance form (host passcode needed) and the "mark as misread" button for one reading. */
import { useState } from "react";
import { button, C } from "@/app/dashboard/ui";

const input = { minHeight: 44, padding: "8px 12px", border: `1px solid ${C.line}`, borderRadius: 8, font: "inherit", fontSize: 15, boxSizing: "border-box" as const };

export function ActualsForm({ eventId, guests }: { eventId: string; guests: { id: string; label: string }[] }) {
  const [passcode, setPasscode] = useState("");
  const [total, setTotal] = useState("");
  const [per, setPer] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  async function save() {
    const perGuest = Object.entries(per).filter(([, v]) => v !== "").map(([guest_id, v]) => ({ guest_id, arrived_count: Number(v) }));
    const body = perGuest.length ? { perGuest } : { total: Number(total) };
    const res = await fetch(`/api/events/${eventId}/actuals`, { method: "POST", headers: { "Content-Type": "application/json", "x-admin-passcode": passcode }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    setOk(res.ok);
    setMsg(res.ok ? "Saved" : j.message ?? "Failed");
    if (res.ok) window.location.reload();
  }
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 600 }}>Host passcode
        <input type="password" value={passcode} onChange={(e) => setPasscode(e.target.value)} style={{ ...input, width: "100%" }} />
      </label>
      <label style={{ display: "grid", gap: 6, fontSize: 14, fontWeight: 600 }}>Total who came <span style={{ fontWeight: 400, color: C.muted, fontSize: 13 }}>(used if you don&apos;t fill in per-guest counts)</span>
        <input type="number" min={0} value={total} onChange={(e) => setTotal(e.target.value)} style={{ ...input, width: 140 }} />
      </label>
      <fieldset style={{ border: `1px solid ${C.line}`, borderRadius: 10, padding: "8px 14px", margin: 0 }}>
        <legend style={{ fontSize: 14, fontWeight: 600, padding: "0 6px" }}>Or per guest (people who arrived, including plus-ones)</legend>
        {guests.map((g) => (
          <label key={g.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "6px 0", fontSize: 14 }}>
            {g.label}
            <input type="number" min={0} value={per[g.id] ?? ""} onChange={(e) => setPer({ ...per, [g.id]: e.target.value })} style={{ ...input, width: 80 }} />
          </label>
        ))}
      </fieldset>
      <button type="button" onClick={save} style={{ ...button(true), justifyContent: "center", cursor: "pointer", font: "inherit", fontWeight: 600 }}>Save attendance</button>
      {msg && <span role="status" style={{ fontSize: 14, fontWeight: 600, color: ok ? C.brandDark : "#9B2C1F" }}>{msg}</span>}
    </div>
  );
}

export function MarkWrong({ readingId }: { readingId: string }) {
  const [msg, setMsg] = useState("");
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <button type="button" style={{ minHeight: 32, padding: "0 10px", borderRadius: 6, border: `1px solid ${C.line}`, background: "#fff", color: C.body, font: "inherit", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
        onClick={async () => {
          const passcode = window.prompt("Host passcode") ?? "";
          if (!passcode) return;
          const res = await fetch(`/api/readings/${readingId}/mark-wrong`, { method: "POST", headers: { "x-admin-passcode": passcode } });
          setMsg(res.ok ? "Marked" : "Failed");
          if (res.ok) window.location.reload();
        }}>Mark as misread</button>
      {msg && <span role="status" style={{ fontSize: 12, color: C.body }}>{msg}</span>}
    </span>
  );
}
