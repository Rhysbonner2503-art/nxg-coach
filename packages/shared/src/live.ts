import { APP_NAME } from "./brand.js";

export const PHOTO_MAX_BYTES = 1_500_000;
export const PHOTO_MAX_EDGE = 1600;
export const VIDEO_MAX_BYTES = 50 * 1024 * 1024;
export const NEW_PASSWORD_MIN = 8;
export const AUTH_TOKEN_MINUTES = 30;
export const MEDIA_URL_SECONDS = 60 * 10;

export function demoLoginEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.COACH_DEMO_LOGIN === "1";
}

export function configuredDemoPassword(env: NodeJS.ProcessEnv = process.env): string | null {
  if (!demoLoginEnabled(env)) return null;
  const value = env.COACH_DEMO_PASSWORD?.trim() ?? "";
  return value.length > 0 ? value : null;
}

export function passwordAcceptable(password: string): boolean {
  return password.trim().length >= NEW_PASSWORD_MIN;
}

export type ChaseStatus = "due" | "overdue" | "submitted" | "reviewed" | "missed" | null;

export type ChasePerson = {
  id: string;
  name: string;
  email: string;
  status: ChaseStatus;
  dueOn: string | null;
  daysOverdue: number;
  engagementBand: "good" | "watch" | "behind";
  subscriptionStatus: string | null;
  sentToday: string[];
};

export type ChaseAction = {
  clientId: string;
  name: string;
  email: string;
  kind: "checkin_due" | "checkin_overdue" | "at_risk" | "payment_failed";
  reason: string;
};

export function planChase(
  people: ChasePerson[],
  today: string,
  options: { remindOverdueDays: number; silentAfter: number; remindersOn: boolean },
): ChaseAction[] {
  const actions: ChaseAction[] = [];
  for (const person of people) {
    if (options.remindersOn && person.status === "due" && person.dueOn === today && !person.sentToday.includes("checkin_due")) {
      actions.push({ clientId: person.id, name: person.name, email: person.email, kind: "checkin_due", reason: "Check-in is due today" });
    }
    if (
      options.remindersOn
      && (person.status === "overdue" || person.status === "missed")
      && person.daysOverdue >= options.remindOverdueDays
      && !person.sentToday.includes("checkin_overdue")
    ) {
      actions.push({ clientId: person.id, name: person.name, email: person.email, kind: "checkin_overdue", reason: `Check-in is ${person.daysOverdue} days late` });
    }
    const quiet = person.daysOverdue >= options.silentAfter || person.engagementBand === "behind";
    const unpaid = person.subscriptionStatus === "past_due" || person.subscriptionStatus === "unpaid";
    if (unpaid && !person.sentToday.includes("payment_failed")) {
      actions.push({ clientId: person.id, name: person.name, email: person.email, kind: "payment_failed", reason: "Subscription payment failed" });
    } else if (quiet && !unpaid && !person.sentToday.includes("at_risk")) {
      actions.push({ clientId: person.id, name: person.name, email: person.email, kind: "at_risk", reason: person.engagementBand === "behind" ? "Engagement has dropped" : "No recent check-in" });
    }
  }
  return actions;
}

export function downscalePlan(width: number, height: number, maxEdge = PHOTO_MAX_EDGE): { width: number; height: number; quality: number } {
  const edge = Math.max(width, height);
  if (edge <= maxEdge) return { width, height, quality: 0.86 };
  const scale = maxEdge / edge;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    quality: 0.8,
  };
}

export function acceptPhoto(bytes: number): { ok: true } | { ok: false; reason: string } {
  if (!Number.isFinite(bytes) || bytes <= 0) return { ok: false, reason: "The photo was empty." };
  if (bytes > PHOTO_MAX_BYTES) return { ok: false, reason: "That photo is over 1.5 MB. It needs to be compressed first." };
  return { ok: true };
}

export function acceptVideo(bytes: number, mime: string): { ok: true } | { ok: false; reason: string } {
  const allowed = ["video/mp4", "video/webm", "video/quicktime"];
  if (!allowed.includes(mime)) return { ok: false, reason: "Send an mp4, webm, or QuickTime video." };
  if (!Number.isFinite(bytes) || bytes <= 0) return { ok: false, reason: "The video was empty." };
  if (bytes > VIDEO_MAX_BYTES) return { ok: false, reason: "That video is over 50 MB." };
  return { ok: true };
}

export type EmailKind = "checkin_due" | "checkin_overdue" | "feedback_ready" | "welcome" | "invite" | "payment_failed" | "magic_link" | "password_reset" | "coach_message";

export function emailCopy(kind: EmailKind, input: { name: string; link?: string; detail?: string }): { subject: string; text: string } {
  const hello = `Hello ${input.name}`;
  const lines: Record<EmailKind, { subject: string; text: string }> = {
    checkin_due: { subject: `${APP_NAME}: your check-in is due`, text: `${hello}\n\nYour check-in is due today. Open the phone app and send front, side and back from the same spot.` },
    checkin_overdue: { subject: `${APP_NAME}: check-in still outstanding`, text: `${hello}\n\nYour check-in is late. ${input.detail ?? "Send it when you can."}` },
    feedback_ready: { subject: `${APP_NAME}: feedback is in`, text: `${hello}\n\nYour coach has sent feedback on your latest check-in. Open the app to read it.` },
    welcome: { subject: `Welcome to ${APP_NAME}`, text: `${hello}\n\nYour account is ready. ${input.link ? `Open ${input.link} to sign in.` : "Open the app to sign in."}` },
    invite: { subject: `${APP_NAME}: your coach invited you`, text: `${hello}\n\nYour coach has opened an account for you. ${input.link ? `Set it up here: ${input.link}` : "Open the app to finish signup."}` },
    payment_failed: { subject: `${APP_NAME}: payment needs attention`, text: `${hello}\n\nA subscription payment did not go through. ${input.link ? `Update the card here: ${input.link}` : "Update the card from the payment page."}` },
    magic_link: { subject: `${APP_NAME}: your sign-in link`, text: `${hello}\n\nThis link signs you in and expires in ${AUTH_TOKEN_MINUTES} minutes.\n${input.link ?? ""}` },
    password_reset: { subject: `${APP_NAME}: reset your password`, text: `${hello}\n\nSet a new password from this link. It expires in ${AUTH_TOKEN_MINUTES} minutes.\n${input.link ?? ""}` },
    coach_message: { subject: `${APP_NAME}: a message from your coach`, text: `${hello}\n\n${input.detail ?? "You have a new message. Open the app to read it."}` },
  };
  return lines[kind];
}

export function pushCopy(kind: "checkin_due" | "checkin_overdue" | "feedback_ready" | "coach_message"): { title: string; body: string } {
  if (kind === "checkin_due") return { title: "Check-in due", body: "Today is your check-in day." };
  if (kind === "checkin_overdue") return { title: "Check-in overdue", body: "Your check-in is still outstanding." };
  if (kind === "feedback_ready") return { title: "Feedback is in", body: "Your coach has replied to your check-in." };
  return { title: "Message from your coach", body: "Open the app to read it." };
}

export type HealthSample = {
  date: string;
  steps?: number;
  weightKg?: number;
  sleepHours?: number;
  restingHr?: number;
  source: "apple-health" | "health-connect" | "mock";
};

export function mockHealthSample(date: string, salt = 1): HealthSample {
  return {
    date,
    steps: 8000 + (salt % 7) * 350,
    weightKg: Math.round((82 + (salt % 5) * 0.1) * 10) / 10,
    sleepHours: 7.2,
    restingHr: 58 + (salt % 4),
    source: "mock",
  };
}

export function healthSampleOk(sample: HealthSample): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sample.date)) return "Date must be YYYY-MM-DD.";
  if (sample.steps != null && (sample.steps < 0 || sample.steps > 200_000)) return "Steps are out of range.";
  if (sample.weightKg != null && (sample.weightKg < 30 || sample.weightKg > 300)) return "Weight is out of range.";
  if (sample.sleepHours != null && (sample.sleepHours < 0 || sample.sleepHours > 24)) return "Sleep is out of range.";
  if (sample.restingHr != null && (sample.restingHr < 30 || sample.restingHr > 220)) return "Resting heart rate is out of range.";
  return null;
}

export type ProviderEnv = {
  STORAGE_PROVIDER?: string;
  S3_BUCKET?: string;
  S3_ACCESS_KEY_ID?: string;
  S3_SECRET_ACCESS_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  EXPO_ACCESS_TOKEN?: string;
  EMAIL_PROVIDER?: string;
  RESEND_API_KEY?: string;
  POSTMARK_SERVER_TOKEN?: string;
  STRIPE_SECRET_KEY?: string;
  BILLING_LIVE?: string;
  SMS_PROVIDER?: string;
  [key: string]: string | undefined;
};

export function storageMode(env: ProviderEnv): "disk" | "s3" | "supabase" {
  if (env.STORAGE_PROVIDER === "s3" && env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY) return "s3";
  if (env.STORAGE_PROVIDER === "supabase" && env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) return "supabase";
  return "disk";
}

export function pushMode(env: ProviderEnv): "expo" | "log" {
  return env.EXPO_ACCESS_TOKEN?.trim() ? "expo" : "log";
}

export function emailMode(env: ProviderEnv): "resend" | "postmark" | "log" {
  if (env.EMAIL_PROVIDER === "resend" && env.RESEND_API_KEY?.trim()) return "resend";
  if (env.EMAIL_PROVIDER === "postmark" && env.POSTMARK_SERVER_TOKEN?.trim()) return "postmark";
  if (env.RESEND_API_KEY?.trim() && env.EMAIL_PROVIDER !== "postmark") return "resend";
  if (env.POSTMARK_SERVER_TOKEN?.trim()) return "postmark";
  return "log";
}

export function billingMode(env: ProviderEnv): "stripe-test" | "stripe-live" | "mock" {
  const key = env.STRIPE_SECRET_KEY?.trim() ?? "";
  if (!key) return "mock";
  if (key.startsWith("sk_test_")) return "stripe-test";
  if (key.startsWith("sk_live_") && env.BILLING_LIVE === "1") return "stripe-live";
  throw new Error("Refusing a live Stripe secret. Use a test key (sk_test_...) or leave it empty. Set BILLING_LIVE=1 only when you are going live.");
}

export function smsMode(env: ProviderEnv): "stub" {
  void env.SMS_PROVIDER;
  return "stub";
}

export type BillingEvent = {
  type: "checkout.completed" | "invoice.payment_failed" | "customer.subscription.updated" | "customer.subscription.deleted";
  clientId: string;
  planId: string | null;
  status: "trialing" | "active" | "past_due" | "canceled" | "unpaid";
  customerId: string | null;
  subscriptionId: string | null;
};

export function billingStatusFor(type: BillingEvent["type"], fallback: BillingEvent["status"] = "active"): BillingEvent["status"] {
  if (type === "invoice.payment_failed") return "past_due";
  if (type === "customer.subscription.deleted") return "canceled";
  if (type === "checkout.completed") return "active";
  return fallback;
}
