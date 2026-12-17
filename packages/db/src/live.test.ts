import { describe, expect, it } from "vitest";
import { Forbidden, billingMode } from "@coach/shared";
import { openMemory } from "./sql.js";
import { seed } from "./seed.js";
import { login } from "./store.js";
import { applyBilling, applyHealthSample, consumeAuthToken, demoLogin, issueAuthToken, mediaRecord, recordMedia, resetPassword, runChase } from "./live-store.js";
import { createHmac } from "node:crypto";
import { signMedia, verifyMedia, webhookTrusted } from "./sign.js";

async function db() {
  const database = await openMemory();
  await seed(database, "2026-12-16");
  return database;
}

describe("demo login gate", () => {
  it("refuses the seeded password when the local flag is off", async () => {
    const database = await db();
    const previousLogin = process.env.COACH_DEMO_LOGIN;
    const previousPassword = process.env.COACH_DEMO_PASSWORD;
    delete process.env.COACH_DEMO_LOGIN;
    delete process.env.COACH_DEMO_PASSWORD;
    try {
      expect(await login(database, "rhys@demo.coachapp.test", "demo")).toBeNull();
      expect(await demoLogin(database, "alex.mercer@demo.coachapp.test")).toBeNull();
      expect(await issueAuthToken(database, "rhys@demo.coachapp.test", "magic")).toBeNull();
    } finally {
      process.env.COACH_DEMO_LOGIN = previousLogin;
      process.env.COACH_DEMO_PASSWORD = previousPassword;
    }
  });
});

describe("magic link and reset", () => {
  it("signs in once from a link and replaces the password", async () => {
    const database = await db();
    const issued = await issueAuthToken(database, "alex.mercer@demo.coachapp.test", "magic");
    expect(issued?.token).toBeTruthy();
    const consumed = await consumeAuthToken(database, issued!.token, "magic");
    expect(consumed?.user_id).toBe("cli_alex");
    expect(await consumeAuthToken(database, issued!.token, "magic")).toBeNull();
    const reset = await issueAuthToken(database, "alex.mercer@demo.coachapp.test", "reset");
    await resetPassword(database, reset!.token, "a-new-local-password");
    expect(await login(database, "alex.mercer@demo.coachapp.test", "demo")).toBeNull();
    expect((await login(database, "alex.mercer@demo.coachapp.test", "a-new-local-password"))?.session.role).toBe("client");
  });
});

describe("media, health, billing and chase", () => {
  it("keeps a photo private to that client and stores health and a failed payment", async () => {
    const database = await db();
    const alex = (await login(database, "alex.mercer@demo.coachapp.test", "demo"))!;
    const jordan = (await login(database, "jordan.hale@demo.coachapp.test", "demo"))!;
    const saved = await recordMedia(database, alex.session, {
      clientId: alex.session.clientId!,
      kind: "photo",
      pose: "front",
      purpose: "check-in",
      mime: "image/jpeg",
      bytes: 1200,
    });
    expect(saved.key).toContain("cli_alex");
    await expect(mediaRecord(database, jordan.session, saved.id)).rejects.toThrow(Forbidden);
    await expect(recordMedia(database, alex.session, {
      clientId: alex.session.clientId!,
      kind: "video",
      purpose: "posing",
      mime: "video/mp4",
      bytes: 60 * 1024 * 1024,
    })).rejects.toThrow(/50 MB/);
    await applyHealthSample(database, alex.session, {
      date: "2026-12-16",
      steps: 9000,
      weightKg: 83.4,
      sleepHours: 7.4,
      restingHr: 57,
      source: "mock",
    });
    await applyBilling(database, {
      type: "invoice.payment_failed",
      clientId: "cli_alex",
      planId: null,
      status: "past_due",
      customerId: "cus_test",
      subscriptionId: "sub_test",
    });
    const actions = await runChase(database, "2026-12-16");
    expect(actions.some((item) => item.kind === "checkin_due" || item.kind === "checkin_overdue" || item.kind === "payment_failed")).toBe(true);
    const signature = signMedia("med_1", 2_000, "secret");
    expect(verifyMedia("med_1", 2_000, signature, "secret", 1_999_000)).toBe(true);
    expect(verifyMedia("med_1", 2_000, signature, "secret", 2_000_001)).toBe(false);
    const raw = JSON.stringify({ type: "invoice.payment_failed" });
    const stamp = "1700000000";
    const signed = createHmac("sha256", "whsec_test").update(`${stamp}.${raw}`).digest("hex");
    expect(webhookTrusted(raw, `t=${stamp},v1=${signed}`, "whsec_test")).toBe(true);
    expect(webhookTrusted(raw, `t=${stamp},v1=nope`, "whsec_test")).toBe(false);
    expect(() => billingMode({ STRIPE_SECRET_KEY: "sk_live_secret" })).toThrow(/live Stripe/);
    expect(billingMode({ STRIPE_SECRET_KEY: "sk_live_secret", BILLING_LIVE: "1" })).toBe("stripe-live");
    expect(billingMode({ STRIPE_SECRET_KEY: "sk_test_123" })).toBe("stripe-test");
    expect(billingMode({})).toBe("mock");
  });
});
