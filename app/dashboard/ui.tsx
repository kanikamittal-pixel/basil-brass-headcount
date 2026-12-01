/** One job: the dashboard's shared look (teal-and-pastel palette, cards, headings, bar chart), its top bar and footer. */
import type { CSSProperties, ReactNode } from "react";

export const C = {
  ink: "#14292A", muted: "#5E6F6F", body: "#3A4B4B", line: "#E3ECEB", soft: "#EEF4F3", bg: "#F5F9F8",
  brand: "#25706E", brandDark: "#1C5654", brandSoft: "#DDF1EE",
  // pastel chart colours (each bar also shows its label and value as text, never colour alone)
  yellow: "#F7D46B", coral: "#F2897C", green: "#8EDC9E", teal: "#62C9C0",
};
const FONT = "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif";
export const card: CSSProperties = { background: "#fff", border: `1px solid ${C.line}`, borderRadius: 16, padding: 22, boxShadow: "0 10px 30px rgba(20, 70, 70, 0.07)" };
export const h2: CSSProperties = { margin: 0, fontSize: 20, fontWeight: 700, letterSpacing: "-0.01em" };
export const pill = (bg: string, fg: string): CSSProperties => ({ display: "inline-block", padding: "3px 10px", borderRadius: 99, fontSize: 12, fontWeight: 600, background: bg, color: fg });
export const button = (primary = true): CSSProperties => ({
  minHeight: 44, display: "inline-flex", alignItems: "center", padding: "0 20px", borderRadius: 6, fontWeight: 600, fontSize: 14, textDecoration: "none",
  border: `1px solid ${C.brand}`, background: primary ? C.brand : "#fff", color: primary ? "#fff" : C.brand,
});
export const time = (d: Date) => d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/** Small uppercase teal label with a short rule after it, above a heading. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
      <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: C.brand, background: C.brandSoft, padding: "3px 8px", borderRadius: 4 }}>{children}</span>
      <span aria-hidden="true" style={{ width: 56, height: 2, background: C.brand, opacity: 0.5 }} />
    </div>
  );
}

/** Page opening: eyebrow, big headline with one teal word, a sentence, and an optional panel on the right. */
export function Hero({ eyebrow, before, accent, after, sub, aside }: { eyebrow: string; before: string; accent: string; after?: string; sub: ReactNode; aside?: ReactNode }) {
  return (
    <section style={{ display: "flex", flexWrap: "wrap", gap: 32, alignItems: "center", justifyContent: "space-between", margin: "8px 0 36px" }}>
      <div style={{ flex: "1 1 420px", minWidth: 0 }}>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 style={{ margin: "4px 0 12px", fontSize: "clamp(34px, 4.4vw, 52px)", lineHeight: 1.1, fontWeight: 800, letterSpacing: "-0.02em" }}>
          {before} <span style={{ color: C.brand }}>{accent}</span>{after ? ` ${after}` : ""}
        </h1>
        <p style={{ margin: 0, color: C.body, fontSize: 16, maxWidth: 520 }}>{sub}</p>
      </div>
      {aside && <div style={{ flex: "1 1 380px", minWidth: 0, maxWidth: 520 }}>{aside}</div>}
    </section>
  );
}

/** Vertical bar chart in pastel colours; every bar carries its value and label as text. */
export function Bars({ title, items, caption }: { title: string; items: { label: string; value: number; color: string }[]; caption?: ReactNode }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <figure style={{ ...card, margin: 0 }}>
      <figcaption style={{ fontSize: 14, fontWeight: 600, color: C.brand, marginBottom: 16 }}>{title}</figcaption>
      <div role="list" style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-around", gap: 16, height: 170, borderBottom: `1px solid ${C.line}` }}>
        {items.map((i) => (
          <div role="listitem" key={i.label} aria-label={`${i.label}: ${i.value}`} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%", flex: 1, maxWidth: 56 }}>
            <span style={{ fontSize: 14, fontWeight: 700, marginBottom: 6, fontVariantNumeric: "tabular-nums" }}>{i.value}</span>
            <span style={{ width: "100%", height: `${Math.max(4, (i.value / max) * 120)}px`, background: i.color, borderRadius: "6px 6px 2px 2px" }} />
          </div>
        ))}
      </div>
      <div aria-hidden="true" style={{ display: "flex", justifyContent: "space-around", gap: 16, marginTop: 8 }}>
        {items.map((i) => <span key={i.label} style={{ flex: 1, maxWidth: 56, textAlign: "center", fontSize: 12, color: C.muted, lineHeight: 1.3 }}>{i.label}</span>)}
      </div>
      {caption && <p style={{ margin: "12px 0 0", fontSize: 13, color: C.muted }}>{caption}</p>}
    </figure>
  );
}

/** A summary number card with a pastel icon dot. */
export function Stat({ label, value, sub, color, warn }: { label: string; value: string; sub: string; color: string; warn?: boolean }) {
  return (
    <div style={{ ...card, ...(warn ? { background: "#FFF8E6", borderColor: "#F0DFAE" } : {}) }}>
      <span aria-hidden="true" style={{ display: "inline-grid", placeItems: "center", width: 36, height: 36, borderRadius: 99, background: color, marginBottom: 12 }}>
        <span style={{ width: 12, height: 12, borderRadius: 99, background: "#fff" }} />
      </span>
      <div style={{ fontSize: 13, color: C.muted, fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.01em" }}>{value}</div>
      <div style={{ fontSize: 13, color: C.muted }}>{sub}</div>
    </div>
  );
}

const TABS = [{ id: "events", label: "Events", href: "/dashboard" }, { id: "rules", label: "Rules & learning", href: "/dashboard/rules" }] as const;

/** Breaks out of the narrow root layout so the dashboard can use the full width; top bar, content, teal footer. */
export function Shell({ tab, children }: { tab: (typeof TABS)[number]["id"] | "upload"; children: ReactNode }) {
  const navLink = (on: boolean): CSSProperties => ({ minHeight: 44, display: "inline-flex", alignItems: "center", padding: "0 14px", textDecoration: "none", fontSize: 15, fontWeight: on ? 700 : 500, color: on ? C.brand : C.body, borderBottom: `2px solid ${on ? C.brand : "transparent"}` });
  return (
    <div className="bb-dash" style={{ position: "relative", left: "50%", transform: "translateX(-50%)", width: "min(1240px, calc(100vw - 32px))", color: C.ink, lineHeight: 1.5, fontFamily: FONT, marginTop: -16 }}>
      <style>{`.bb-dash a { color: ${C.brand}; text-underline-offset: 3px; } .bb-dash a:hover { color: ${C.brandDark}; } .bb-dash a:focus-visible { outline: 2px solid ${C.brand}; outline-offset: 2px; border-radius: 4px; }`}</style>
      <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 32px", padding: "8px 0 28px" }}>
        <a href="/dashboard" style={{ fontSize: 20, fontWeight: 800, color: C.ink, textDecoration: "none", letterSpacing: "-0.01em" }}>Basil &amp; Brass</a>
        <nav aria-label="Dashboard" style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "0 auto" }}>
          {TABS.map((t) => <a key={t.id} href={t.href} aria-current={t.id === tab ? "page" : undefined} style={navLink(t.id === tab)}>{t.label}</a>)}
          <a href="/dashboard#emails" style={navLink(false)}>Read emails</a>
          <a href="/privacy" style={navLink(false)}>Privacy</a>
        </nav>
        <a href="/" style={button(true)}>Upload guest list</a>
      </header>
      {children}
      <footer style={{ marginTop: 48, background: C.brandDark, color: "#E6F2F0", borderRadius: 16, padding: "28px 32px", display: "flex", flexWrap: "wrap", gap: "16px 48px", justifyContent: "space-between", fontSize: 14 }}>
        <div style={{ maxWidth: 360 }}>
          <div style={{ fontWeight: 800, fontSize: 17, color: "#fff", marginBottom: 6 }}>Basil &amp; Brass Headcount</div>
          Invitations, reminders and replies by email, read for you, with one final headcount when the RSVP window closes.
        </div>
        <nav aria-label="Footer" style={{ display: "grid", gap: 6, alignContent: "start" }}>
          <a href="/dashboard" style={{ color: "#fff" }}>Events</a>
          <a href="/dashboard/rules" style={{ color: "#fff" }}>Rules &amp; learning</a>
          <a href="/" style={{ color: "#fff" }}>Upload guest list</a>
          <a href="/privacy" style={{ color: "#fff" }}>Privacy policy</a>
        </nav>
        <div style={{ alignSelf: "end", color: "#B9D6D2" }}>The scheduler checks every minute; open events update on screen every 30 seconds.</div>
      </footer>
    </div>
  );
}
