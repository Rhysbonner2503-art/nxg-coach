import { NextRequest, NextResponse } from "next/server";
import { billingMode, billingStatusFor, type BillingEvent } from "@coach/shared";
import { applyBilling, getDatabase, webhookTrusted } from "@coach/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const raw = await req.text();
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim() ?? "";
  const header = req.headers.get("stripe-signature") ?? req.headers.get("x-test-signature");
  try {
    billingMode(process.env);
  } catch {
    return NextResponse.json({ error: "Live Stripe keys are refused." }, { status: 400 });
  }
  if (!secret || !webhookTrusted(raw, header, secret)) {
    return NextResponse.json({ error: "Webhook signature did not match." }, { status: 400 });
  }
  const body = JSON.parse(raw) as { type?: string; data?: { object?: Record<string, unknown> } };
  const object = body.data?.object ?? {};
  const type = body.type ?? "";
  const known = type === "checkout.session.completed" || type === "invoice.payment_failed" || type === "customer.subscription.updated" || type === "customer.subscription.deleted";
  if (!known) return NextResponse.json({ ok: true, ignored: true });
  const mapped: BillingEvent["type"] = type === "checkout.session.completed"
    ? "checkout.completed"
    : type === "invoice.payment_failed"
      ? "invoice.payment_failed"
      : type === "customer.subscription.deleted"
        ? "customer.subscription.deleted"
        : "customer.subscription.updated";
  const meta = object.metadata as { clientId?: string } | undefined;
  const clientId = String(object.client_reference_id ?? meta?.clientId ?? "");
  if (!clientId) return NextResponse.json({ ok: true, ignored: true });
  const status = billingStatusFor(mapped, (object.status as BillingEvent["status"]) || "active");
  await applyBilling(await getDatabase(), {
    type: mapped,
    clientId,
    planId: null,
    status,
    customerId: object.customer ? String(object.customer) : null,
    subscriptionId: object.subscription ? String(object.subscription) : object.id ? String(object.id) : null,
  });
  return NextResponse.json({ ok: true });
}
