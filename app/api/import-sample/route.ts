import { readFileSync } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export function GET() {
  const file = path.join(process.cwd(), "fixtures", "sample-import.json");
  const body = readFileSync(file, "utf8");
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": "attachment; filename=\"sample-import.json\"",
    },
  });
}
