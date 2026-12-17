import { describe, expect, it } from "vitest";
import { APP_NAME } from "./brand.js";
import {
  acceptPhoto,
  acceptVideo,
  billingMode,
  billingStatusFor,
  configuredDemoPassword,
  demoLoginEnabled,
  downscalePlan,
  emailCopy,
  emailMode,
  healthSampleOk,
  mockHealthSample,
  passwordAcceptable,
  planChase,
  pushCopy,
  pushMode,
  smsMode,
  storageMode,
} from "./live.js";

const person = {
  id: "cli_1",
  name: "Alex",
  email: "alex@demo.coachapp.test",
  status: "due" as const,
  dueOn: "2026-12-16",
  daysOverdue: 0,
  engagementBand: "good" as const,
  subscriptionStatus: "active",
  sentToday: [] as string[],
};

describe("brand and demo gate", () => {
  it("keeps the placeholder name in one constant", () => {
    expect(APP_NAME).toBe("Coach App");
  });

  it("enables the seeded password only when the flag and a password are set", () => {
    expect(demoLoginEnabled({})).toBe(false);
    expect(configuredDemoPassword({ COACH_DEMO_LOGIN: "1" })).toBeNull();
    expect(configuredDemoPassword({ COACH_DEMO_LOGIN: "1", COACH_DEMO_PASSWORD: "local-only" })).toBe("local-only");
    expect(passwordAcceptable("short")).toBe(false);
    expect(passwordAcceptable("long-enough")).toBe(true);
  });
});

describe("chase", () => {
  const options = { remindOverdueDays: 1, silentAfter: 14, remindersOn: true };

  it("reminds on the due day, nudges when late, and flags a quiet or unpaid client once", () => {
    const due = planChase([person], "2026-12-16", options);
    expect(due.map((item) => item.kind)).toEqual(["checkin_due"]);
    const late = planChase([{ ...person, status: "overdue", daysOverdue: 3, sentToday: [] }], "2026-12-16", options);
    expect(late.map((item) => item.kind)).toEqual(["checkin_overdue"]);
    const quiet = planChase([{ ...person, status: "reviewed", engagementBand: "behind", daysOverdue: 20 }], "2026-12-16", options);
    expect(quiet.map((item) => item.kind)).toEqual(["at_risk"]);
    const unpaid = planChase([{ ...person, status: "reviewed", subscriptionStatus: "past_due" }], "2026-12-16", options);
    expect(unpaid.map((item) => item.kind)).toEqual(["payment_failed"]);
    const again = planChase([{ ...person, sentToday: ["checkin_due"] }], "2026-12-16", options);
    expect(again).toEqual([]);
    expect(planChase([person], "2026-12-16", { ...options, remindersOn: false })).toEqual([]);
  });
});

describe("media", () => {
  it("plans a smaller photo and refuses oversized or unknown video", () => {
    expect(downscalePlan(3200, 1600)).toEqual({ width: 1600, height: 800, quality: 0.8 });
    expect(acceptPhoto(1000).ok).toBe(true);
    expect(acceptPhoto(2_000_000).ok).toBe(false);
    expect(acceptVideo(1000, "video/mp4").ok).toBe(true);
    expect(acceptVideo(1000, "video/avi").ok).toBe(false);
    expect(acceptVideo(60 * 1024 * 1024, "video/mp4").ok).toBe(false);
  });

});

describe("messages and providers", () => {
  it("writes the transactional emails and push lines", () => {
    expect(emailCopy("feedback_ready", { name: "Riley" }).subject).toContain(APP_NAME);
    expect(emailCopy("magic_link", { name: "Riley", link: "https://example.test/login/magic?token=abc" }).text).toContain("token=abc");
    expect(pushCopy("coach_message").title).toContain("coach");
  });

  it("picks adapters from env and refuses a live Stripe key", () => {
    expect(storageMode({})).toBe("disk");
    expect(storageMode({ STORAGE_PROVIDER: "s3", S3_BUCKET: "b", S3_ACCESS_KEY_ID: "a", S3_SECRET_ACCESS_KEY: "s" })).toBe("s3");
    expect(storageMode({ STORAGE_PROVIDER: "supabase", SUPABASE_URL: "https://example.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "k" })).toBe("supabase");
    expect(pushMode({})).toBe("log");
    expect(pushMode({ EXPO_ACCESS_TOKEN: "exp" })).toBe("expo");
    expect(emailMode({})).toBe("log");
    expect(emailMode({ RESEND_API_KEY: "re_test" })).toBe("resend");
    expect(emailMode({ EMAIL_PROVIDER: "postmark", POSTMARK_SERVER_TOKEN: "pm" })).toBe("postmark");
    expect(billingMode({})).toBe("mock");
    expect(billingMode({ STRIPE_SECRET_KEY: "sk_test_123" })).toBe("stripe-test");
    expect(() => billingMode({ STRIPE_SECRET_KEY: "sk_live_123" })).toThrow(/live Stripe/);
    expect(smsMode({})).toBe("stub");
    expect(billingStatusFor("invoice.payment_failed")).toBe("past_due");
  });

  it("accepts a mock health sample and rejects a bad heart rate", () => {
    const sample = mockHealthSample("2026-12-16", 2);
    expect(healthSampleOk(sample)).toBeNull();
    expect(sample.source).toBe("mock");
    expect(healthSampleOk({ ...sample, restingHr: 10 })).toMatch(/heart rate/);
  });
});
