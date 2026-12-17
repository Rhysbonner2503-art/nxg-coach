import { NextRequest, NextResponse } from "next/server";
import { saveOuraToken } from "@coach/db";
import { getDatabase } from "@coach/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code") ?? "";
  const client = req.nextUrl.searchParams.get("state") ?? "";
  if (!code || !client) return NextResponse.json({ error: "Oura did not return a code." }, { status: 400 });
  const redirectUri = `${req.nextUrl.origin}/api/wearables/oura/callback`;
  const response = await fetch("https://api.ouraring.com/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      client_id: process.env.OURA_CLIENT_ID ?? "",
      client_secret: process.env.OURA_CLIENT_SECRET ?? "",
      redirect_uri: redirectUri,
    }),
  });
  if (!response.ok) return NextResponse.json({ error: "Oura refused the connection." }, { status: 502 });
  const token = await response.json() as { access_token?: string; refresh_token?: string };
  if (!token.access_token) return NextResponse.json({ error: "Oura did not return a token." }, { status: 502 });
  await saveOuraToken(await getDatabase(), client, token.access_token, token.refresh_token ?? null);
  return NextResponse.redirect(new URL(`/clients/${client}?oura=connected`, req.url));
}
