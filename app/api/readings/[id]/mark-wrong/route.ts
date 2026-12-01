import { NextResponse } from "next/server";
import { getDeps } from "@/lib/deps";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { store } = await getDeps();
  if (!(await store.listReadings()).some((r) => r.id === id)) return NextResponse.json({ ok: false, message: "Reading not found." }, { status: 404 });
  await store.updateReading(id, { host_marked_wrong: true });
  return NextResponse.json({ ok: true });
}
