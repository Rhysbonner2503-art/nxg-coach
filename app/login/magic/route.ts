import { NextRequest, NextResponse } from "next/server";
import { consumeAuthToken, openSession, getDatabase } from "@coach/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const row = token ? await consumeAuthToken(await getDatabase(), token, "magic") : null;
  const opened = row ? await openSession(await getDatabase(), row.user_id) : null;
  if (!opened) return NextResponse.redirect(new URL("/login?link=expired", req.url));
  const dest = opened.session.role === "coach" ? "/clients" : `/phone/?viewAs=${opened.token}`;
  const response = NextResponse.redirect(new URL(dest, req.url));
  response.cookies.set("coach_session", opened.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
