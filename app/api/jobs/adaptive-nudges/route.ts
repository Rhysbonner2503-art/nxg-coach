import { NextRequest, NextResponse } from "next/server";
import { cronHttpStatus } from "@coach/shared";
import { clockOrLondon, getDatabase, runAdaptiveNudges, seededToday } from "@coach/db";
import { deliverAdaptiveNudges } from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (cronHttpStatus(req.headers.get("authorization"), process.env.CRON_SECRET) === 401) {
    return NextResponse.json({ error: "The scheduler secret is missing or wrong." }, { status: 401 });
  }
  const db = await getDatabase();
  const today = await seededToday(db);
  const clock = clockOrLondon(req.nextUrl.searchParams.get("clock") ?? "12:30");
  const result = await runAdaptiveNudges(db, today, clock);
  await deliverAdaptiveNudges(db, result.sent);
  return NextResponse.json({
    ok: true,
    date: today,
    clock,
    sent: result.sent.length,
    duplicates: result.duplicates.length,
    held: result.held,
    items: result.sent.map((item) => ({ clientId: item.clientId, pillar: item.pillar })),
  });
}
