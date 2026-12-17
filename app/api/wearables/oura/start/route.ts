import { NextRequest, NextResponse } from "next/server";
import { ouraAuthorizeUrl, ouraMode } from "@coach/shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const client = req.nextUrl.searchParams.get("client") ?? "";
  if (!client) return NextResponse.json({ error: "Name the client." }, { status: 400 });
  const redirectUri = `${req.nextUrl.origin}/api/wearables/oura/callback`;
  const url = ouraAuthorizeUrl(process.env, redirectUri, client);
  if (ouraMode(process.env) === "mock" || !url) {
    return NextResponse.redirect(new URL(`/clients/${client}/settings?oura=mock`, req.url));
  }
  return NextResponse.redirect(url);
}
