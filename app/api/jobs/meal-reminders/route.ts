import { NextRequest, NextResponse } from "next/server";
import { clockOrLondon, getDatabase, runMealReminders, seededToday } from "@coach/db";
import { deliverMealReminders } from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  const header = req.headers.get("authorization") ?? "";
  if (!secret || header !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "The scheduler secret is missing or wrong." }, { status: 401 });
  }
  const db = await getDatabase();
  const today = await seededToday(db);
  const clock = clockOrLondon(req.nextUrl.searchParams.get("clock") ?? undefined);
  const result = await runMealReminders(db, today, clock);
  await deliverMealReminders(db, result.sent);
  return NextResponse.json({
    ok: true,
    date: today,
    clock,
    sent: result.sent.length,
    suppressed: result.suppressed.length,
    duplicates: result.duplicates,
    items: [...result.sent, ...result.suppressed].map((item) => ({ clientId: item.clientId, meal: item.meal, kind: item.kind, status: item.status })),
  });
}
