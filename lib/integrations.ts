import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  billingMode,
  emailCopy,
  emailMode,
  pushCopy,
  pushMode,
  smsMode,
  storageMode,
  type EmailKind,
} from "@coach/shared";
import { clientContact, deviceTokensFor, logOutbox, type DB } from "@coach/db";

function dataDir(): string {
  const dir = path.join(process.cwd(), ".data");
  mkdirSync(dir, { recursive: true });
  return dir;
}

function logLine(file: string, line: string) {
  appendFileSync(path.join(dataDir(), file), `${new Date().toISOString()} ${line}\n`);
  console.log(line);
}

export async function sendEmail(kind: EmailKind, to: string, name: string, link?: string, detail?: string) {
  const copy = emailCopy(kind, { name, link, detail });
  const mode = emailMode(process.env);
  if (mode === "log") {
    logLine("mail.log", `[${kind}] to=${to} subject=${copy.subject} ${copy.text.replaceAll("\n", " | ")}`);
    return { id: "log", mode };
  }
  if (mode === "resend") {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "Coach App <noreply@example.com>",
        to,
        subject: copy.subject,
        text: copy.text,
      }),
    });
    if (!response.ok) throw new Error("Email provider refused the message.");
    return { id: "resend", mode };
  }
  const response = await fetch("https://api.postmarkapp.com/email", {
    method: "POST",
    headers: {
      "X-Postmark-Server-Token": process.env.POSTMARK_SERVER_TOKEN ?? "",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      From: process.env.EMAIL_FROM || "noreply@example.com",
      To: to,
      Subject: copy.subject,
      TextBody: copy.text,
    }),
  });
  if (!response.ok) throw new Error("Email provider refused the message.");
  return { id: "postmark", mode };
}

export async function deliverAdaptiveNudges(db: DB, sent: { clientId: string; pillar: string; title: string; body: string }[]) {
  for (const item of sent) {
    const tokens = await deviceTokensFor(db, item.clientId);
    logLine("push.log", `[adaptive_${item.pillar}] user=${item.clientId} devices=${tokens.length} ${item.title} — ${item.body}`);
    if (tokens.length === 0 || pushMode(process.env) === "log") continue;
    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(tokens.map((row) => ({ to: row.token, title: item.title, body: item.body, sound: "default" }))),
    });
  }
}

export async function deliverMealReminders(db: DB, sent: { clientId: string; kind: string; title: string; body: string }[]) {
  for (const item of sent) {
    const tokens = await deviceTokensFor(db, item.clientId);
    logLine("push.log", `[meal_${item.kind}] user=${item.clientId} devices=${tokens.length} ${item.title} — ${item.body}`);
    if (tokens.length === 0 || pushMode(process.env) === "log") continue;
    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(tokens.map((row) => ({ to: row.token, title: item.title, body: item.body, sound: "default" }))),
    });
  }
}

export async function sendPush(db: DB, userId: string, kind: "checkin_due" | "checkin_overdue" | "feedback_ready" | "coach_message") {
  const tokens = await deviceTokensFor(db, userId);
  const copy = pushCopy(kind);
  if (tokens.length === 0) return { sent: 0, mode: pushMode(process.env) };
  if (pushMode(process.env) === "log") {
    logLine("push.log", `[${kind}] user=${userId} devices=${tokens.length} ${copy.title}`);
    return { sent: tokens.length, mode: "log" as const };
  }
  const response = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(tokens.map((row) => ({ to: row.token, title: copy.title, body: copy.body, sound: "default" }))),
  });
  if (!response.ok) throw new Error("Expo push refused the message.");
  return { sent: tokens.length, mode: "expo" as const };
}

export async function sendSms(to: string, body: string) {
  smsMode(process.env);
  logLine("sms.log", `stub to=${to} ${body}`);
  return { delivered: false, stub: true };
}

function mediaRoot(): string {
  const dir = path.join(dataDir(), "media");
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function storageKind(): "disk" | "s3" | "supabase" {
  return storageMode(process.env);
}

export async function putObject(key: string, bytes: Buffer, mime = "application/octet-stream") {
  const file = path.join(mediaRoot(), key.replaceAll("/", "__"));
  writeFileSync(file, bytes);
  const mode = storageKind();
  if (mode === "supabase") {
    const root = process.env.SUPABASE_URL?.replace(/\/$/, "");
    await fetch(`${root}/storage/v1/object/progress/${key}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
        "Content-Type": mime,
      },
      body: new Uint8Array(bytes),
    });
  }
  if (mode === "s3") {
    logLine("storage.log", `s3 bucket=${process.env.S3_BUCKET} key=${key} bytes=${bytes.length} (local copy kept; set S3_ENDPOINT when the signing client is deployed)`);
  }
}

export function readObject(key: string): Buffer | null {
  const file = path.join(mediaRoot(), key.replaceAll("/", "__"));
  try {
    return readFileSync(file);
  } catch {
    return null;
  }
}

export async function notifyClient(db: DB, clientId: string, kind: EmailKind, pushKind?: "checkin_due" | "checkin_overdue" | "feedback_ready" | "coach_message", link?: string, detail?: string) {
  const person = await clientContact(db, clientId);
  if (!person) return;
  await sendEmail(kind, person.email, person.name, link, detail);
  if (pushKind) await sendPush(db, clientId, pushKind);
  await logOutbox(db, kind, clientId, "email", { email: person.email });
}

function stripeKey(): string {
  const mode = billingMode(process.env);
  if (mode === "mock") return "";
  return process.env.STRIPE_SECRET_KEY?.trim() ?? "";
}

export async function startCheckout(input: { clientId: string; planName: string; amountPence: number; interval: "month" | "year"; origin: string }) {
  const key = stripeKey();
  if (!key) return { url: `${input.origin}/pay?client=${encodeURIComponent(input.clientId)}&plan=${encodeURIComponent(input.planName)}&amount=${input.amountPence}` };
  const body = new URLSearchParams();
  body.set("mode", "subscription");
  body.set("client_reference_id", input.clientId);
  body.set("success_url", `${input.origin}/pay?result=ok`);
  body.set("cancel_url", `${input.origin}/pay?result=cancel`);
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", "gbp");
  body.set("line_items[0][price_data][unit_amount]", String(input.amountPence));
  body.set("line_items[0][price_data][recurring][interval]", input.interval);
  body.set("line_items[0][price_data][product_data][name]", input.planName);
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const payload = await response.json() as { url?: string; error?: { message?: string } };
  if (!response.ok || !payload.url) throw new Error(payload.error?.message || "Stripe did not open Checkout.");
  return { url: payload.url };
}

export async function startPortal(customerId: string, origin: string) {
  const key = stripeKey();
  if (!key) return { url: `${origin}/pay?portal=1&customer=${encodeURIComponent(customerId)}` };
  const body = new URLSearchParams();
  body.set("customer", customerId);
  body.set("return_url", `${origin}/billing`);
  const response = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const payload = await response.json() as { url?: string; error?: { message?: string } };
  if (!response.ok || !payload.url) throw new Error(payload.error?.message || "Stripe did not open the customer portal.");
  return { url: payload.url };
}

export async function deliverChase(db: DB, actions: { kind: string; clientId: string }[]) {
  for (const action of actions) {
    if (action.kind === "at_risk") continue;
    const kind = action.kind === "checkin_due" || action.kind === "checkin_overdue" || action.kind === "payment_failed" ? action.kind : "checkin_overdue";
    const push = action.kind === "checkin_due" || action.kind === "checkin_overdue" ? action.kind : undefined;
    await notifyClient(db, action.clientId, kind, push);
  }
}
