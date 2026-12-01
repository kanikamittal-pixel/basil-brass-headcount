import { NextResponse } from "next/server";
import { getDeps } from "@/lib/deps";
import { findAndSaveSuggestions } from "@/lib/feedback/misreadFinder";

export async function POST() {
  const { store } = await getDeps();
  const saved = await findAndSaveSuggestions(store);
  return NextResponse.json({ ok: true, saved: saved.length });
}
