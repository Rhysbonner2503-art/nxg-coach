import { NextRequest, NextResponse } from "next/server";
import { getDatabase, mediaByKey, verifyMedia } from "@coach/db";
import { readObject } from "@/lib/integrations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const exp = Number(req.nextUrl.searchParams.get("exp") ?? "0");
  const sig = req.nextUrl.searchParams.get("sig") ?? "";
  if (!verifyMedia(id, exp, sig)) return NextResponse.json({ error: "That file link has expired." }, { status: 401 });
  const row = await mediaByKey(await getDatabase(), id);
  if (!row) return NextResponse.json({ error: "No such file." }, { status: 404 });
  const bytes = readObject(row.storage_key);
  if (!bytes) return NextResponse.json({ error: "The file is not on this machine." }, { status: 404 });
  return new NextResponse(new Uint8Array(bytes), { headers: { "Content-Type": row.mime, "Cache-Control": "private, max-age=60" } });
}
