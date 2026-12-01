"use client";
/** One job: while an event is open, re-fetch the page's data every 30 s (no full reload, scroll kept), paused while the tab is hidden. */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export const REFRESH_MS = 30_000;

export function AutoRefresh() {
  const router = useRouter();
  const [at, setAt] = useState(() => new Date());
  useEffect(() => {
    const tick = () => { if (document.visibilityState === "visible") { router.refresh(); setAt(new Date()); } };
    const id = setInterval(tick, REFRESH_MS);
    const onShow = () => { if (document.visibilityState === "visible") tick(); };
    document.addEventListener("visibilitychange", onShow);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", onShow); };
  }, [router]);
  return (
    <p role="status" aria-live="off" style={{ margin: "0 0 16px", fontSize: 13, color: "#5E6F6F" }}>
      <span aria-hidden="true" style={{ display: "inline-block", width: 8, height: 8, borderRadius: 99, background: "#8EDC9E", marginRight: 8 }} />
      Live: updates every 30 seconds while an event is open · last updated {at.toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata" })}
    </p>
  );
}
