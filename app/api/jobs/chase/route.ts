import { NextRequest, NextResponse } from "next/server";
import { runChase, getDatabase } from "@coach/db";
import { deliverChase } from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  const header = req.headers.get("authorization") ?? "";
  if (!secret || header !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "The scheduler secret is missing or wrong." }, { status: 401 });
  }
  const db = await getDatabase();
  const actions = await runChase(db);
  await deliverChase(db, actions);
  return NextResponse.json({ ok: true, sent: actions.length });
}
