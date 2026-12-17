import { createHash, randomBytes } from "node:crypto";
import {
  AUTH_TOKEN_MINUTES,
  Forbidden,
  NotFound,
  acceptPhoto,
  acceptVideo,
  assertCanMutate,
  assertCanReadClient,
  assertCoach,
  daysBetween,
  demoLoginEnabled,
  healthSampleOk,
  passwordAcceptable,
  planChase,
  type BillingEvent,
  type ChasePerson,
  type HealthSample,
} from "@coach/shared";
import { all, get, hashPassword, nid, run, type DB } from "./sql.js";
import { seededToday } from "./seed.js";
import { ValidationError, type Session } from "./store.js";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function userByEmail(db: DB, email: string) {
  return get<{ id: string; role: "coach" | "client"; name: string; email: string; demo_account: number }>(
    db,
    `SELECT id, role, name, email, demo_account FROM users WHERE email = ? AND deleted_at IS NULL`,
    email.trim().toLowerCase(),
  );
}

export async function issueAuthToken(db: DB, email: string, kind: "magic" | "reset" | "invite") {
  const user = await userByEmail(db, email);
  if (!user) return null;
  if (user.demo_account === 1 && !demoLoginEnabled()) return null;
  const token = randomBytes(24).toString("hex");
  const expires = new Date(Date.now() + AUTH_TOKEN_MINUTES * 60 * 1000).toISOString();
  await run(db, `INSERT INTO auth_tokens (token_hash, user_id, kind, expires_at) VALUES (?, ?, ?, ?)`, hashToken(token), user.id, kind, expires);
  return { token, email: user.email, name: user.name, userId: user.id, role: user.role, expires };
}

export async function consumeAuthToken(db: DB, token: string, kind: "magic" | "reset" | "invite") {
  const row = await get<{ user_id: string; expires_at: string; used_at: string | null; role: "coach" | "client"; name: string; demo_account: number }>(
    db,
    `SELECT t.user_id, t.expires_at, t.used_at, u.role, u.name, u.demo_account
     FROM auth_tokens t JOIN users u ON u.id = t.user_id
     WHERE t.token_hash = ? AND t.kind = ? AND u.deleted_at IS NULL`,
    hashToken(token),
    kind,
  );
  if (!row || row.used_at || row.expires_at < new Date().toISOString()) return null;
  if (row.demo_account === 1 && !demoLoginEnabled()) return null;
  await run(db, `UPDATE auth_tokens SET used_at = ? WHERE token_hash = ?`, new Date().toISOString(), hashToken(token));
  return row;
}

export async function resetPassword(db: DB, token: string, password: string) {
  if (!passwordAcceptable(password)) throw new ValidationError("Use at least 8 characters.");
  const row = await consumeAuthToken(db, token, "reset");
  if (!row) throw new ValidationError("That reset link has expired. Ask for another.");
  await run(db, `UPDATE users SET password_hash = ?, demo_account = 0 WHERE id = ?`, hashPassword(password), row.user_id);
}

export async function openSession(db: DB, userId: string) {
  const user = await get<{ id: string; role: "coach" | "client"; name: string }>(db, `SELECT id, role, name FROM users WHERE id = ? AND deleted_at IS NULL`, userId);
  if (!user) return null;
  const token = randomBytes(24).toString("hex");
  await run(db, `INSERT INTO sessions (token, user_id, view_only, created_at) VALUES (?, ?, 0, ?)`, token, user.id, new Date().toISOString());
  return { token, session: { id: user.id, role: user.role, name: user.name, clientId: user.role === "client" ? user.id : null, viewOnly: false } };
}

export async function demoLogin(db: DB, email: string) {
  if (!demoLoginEnabled()) return null;
  const user = await userByEmail(db, email);
  if (!user || user.demo_account !== 1) return null;
  return openSession(db, user.id);
}

export async function saveDeviceToken(db: DB, actor: Session, token: string, platform: string) {
  assertCanMutate(actor);
  const value = token.trim();
  if (value.length < 8) throw new ValidationError("That device token is too short.");
  const existing = await get(db, `SELECT id FROM device_tokens WHERE user_id = ? AND token = ?`, actor.id, value);
  if (existing) return;
  await run(db, `INSERT INTO device_tokens (id, user_id, token, platform, created_at) VALUES (?, ?, ?, ?, ?)`, nid("dev"), actor.id, value, platform || "unknown", new Date().toISOString());
}

export async function deviceTokensFor(db: DB, userId: string) {
  return all<{ token: string }>(db, `SELECT token FROM device_tokens WHERE user_id = ?`, userId);
}

export async function recordMedia(db: DB, actor: Session, input: {
  clientId: string;
  checkinId?: string | null;
  kind: "photo" | "video";
  pose?: string | null;
  purpose: string;
  mime: string;
  bytes: number;
}) {
  assertCanMutate(actor);
  assertCanReadClient(actor, input.clientId);
  if (input.kind === "photo") {
    const check = acceptPhoto(input.bytes);
    if (!check.ok) throw new ValidationError(check.reason);
  } else {
    const check = acceptVideo(input.bytes, input.mime);
    if (!check.ok) throw new ValidationError(check.reason);
  }
  const id = nid("med");
  const key = `${input.clientId}/${id}`;
  await run(
    db,
    `INSERT INTO media_objects (id, client_id, checkin_id, kind, pose, purpose, storage_key, mime, bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    input.clientId,
    input.checkinId ?? null,
    input.kind,
    input.pose ?? null,
    input.purpose,
    key,
    input.mime,
    input.bytes,
    new Date().toISOString(),
  );
  if (input.kind === "photo" && input.checkinId && input.pose) {
    await run(db, `UPDATE checkin_photos SET media_id = ? WHERE checkin_id = ? AND pose = ?`, id, input.checkinId, input.pose);
  }
  return { id, key };
}

export async function mediaRecord(db: DB, actor: Session, id: string) {
  const row = await get<{ id: string; client_id: string; storage_key: string; mime: string; kind: string; pose: string | null; purpose: string }>(
    db,
    `SELECT id, client_id, storage_key, mime, kind, pose, purpose FROM media_objects WHERE id = ?`,
    id,
  );
  if (!row) throw new NotFound("No such file");
  assertCanReadClient(actor, row.client_id);
  return row;
}

export async function mediaByKey(db: DB, id: string) {
  return get<{ id: string; client_id: string; storage_key: string; mime: string }>(db, `SELECT id, client_id, storage_key, mime FROM media_objects WHERE id = ?`, id);
}

export async function applyHealthSample(db: DB, actor: Session, sample: HealthSample) {
  assertCanMutate(actor);
  if (!actor.clientId) throw new Forbidden("Client only");
  const problem = healthSampleOk(sample);
  if (problem) throw new ValidationError(problem);
  const existing = await get<{ id: string }>(db, `SELECT id FROM daily_logs WHERE client_id = ? AND log_date = ?`, actor.clientId, sample.date);
  if (existing) {
    await run(
      db,
      `UPDATE daily_logs SET steps = COALESCE(?, steps), sleep_hours = COALESCE(?, sleep_hours), weight_kg = COALESCE(?, weight_kg), resting_hr = COALESCE(?, resting_hr), health_source = ? WHERE id = ?`,
      sample.steps ?? null,
      sample.sleepHours ?? null,
      sample.weightKg ?? null,
      sample.restingHr ?? null,
      sample.source,
      existing.id,
    );
  } else {
    await run(
      db,
      `INSERT INTO daily_logs (id, client_id, log_date, steps, sleep_hours, weight_kg, resting_hr, health_source) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      nid("day"),
      actor.clientId,
      sample.date,
      sample.steps ?? null,
      sample.sleepHours ?? null,
      sample.weightKg ?? null,
      sample.restingHr ?? null,
      sample.source,
    );
  }
}

export async function latestHealth(db: DB, clientId: string) {
  return get<{ log_date: string; steps: number | null; weight_kg: number | null; sleep_hours: number | null; resting_hr: number | null; health_source: string | null }>(
    db,
    `SELECT log_date, steps, weight_kg, sleep_hours, resting_hr, health_source FROM daily_logs WHERE client_id = ? AND (resting_hr IS NOT NULL OR health_source IS NOT NULL) ORDER BY log_date DESC LIMIT 1`,
    clientId,
  );
}

export async function listPlans(db: DB) {
  return all<{ id: string; name: string; amount_pence: number; interval: string; active: number; stripe_price_id: string | null }>(
    db,
    `SELECT id, name, amount_pence, interval, active, stripe_price_id FROM billing_plans WHERE active = 1 ORDER BY amount_pence`,
  );
}

export async function savePlan(db: DB, actor: Session, input: { name: string; amountPence: number; interval: "month" | "year" }) {
  assertCoach(actor);
  assertCanMutate(actor);
  if (!input.name.trim() || input.amountPence < 100) throw new ValidationError("A plan needs a name and a price of at least £1.");
  const id = nid("planbill");
  await run(db, `INSERT INTO billing_plans (id, name, amount_pence, interval, active) VALUES (?, ?, ?, ?, 1)`, id, input.name.trim(), Math.round(input.amountPence), input.interval);
  return id;
}

export async function subscriptionFor(db: DB, clientId: string) {
  return get<{ client_id: string; plan_id: string | null; status: string; stripe_customer_id: string | null; stripe_subscription_id: string | null }>(
    db,
    `SELECT client_id, plan_id, status, stripe_customer_id, stripe_subscription_id FROM subscriptions WHERE client_id = ?`,
    clientId,
  );
}

export async function listSubscriptions(db: DB, actor: Session) {
  assertCoach(actor);
  return all<{ client_id: string; name: string; status: string; plan_id: string | null; stripe_customer_id: string | null }>(
    db,
    `SELECT s.client_id, u.name, s.status, s.plan_id, s.stripe_customer_id FROM subscriptions s JOIN users u ON u.id = s.client_id ORDER BY u.name`,
  );
}

export async function applyBilling(db: DB, event: BillingEvent) {
  const client = await get(db, `SELECT id FROM clients WHERE id = ?`, event.clientId);
  if (!client) throw new NotFound("No such client");
  const now = new Date().toISOString();
  await run(
    db,
    `INSERT INTO subscriptions (client_id, plan_id, status, stripe_customer_id, stripe_subscription_id, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (client_id) DO UPDATE SET plan_id = EXCLUDED.plan_id, status = EXCLUDED.status, stripe_customer_id = EXCLUDED.stripe_customer_id, stripe_subscription_id = EXCLUDED.stripe_subscription_id, updated_at = EXCLUDED.updated_at`,
    event.clientId,
    event.planId,
    event.status,
    event.customerId,
    event.subscriptionId,
    now,
  );
  if (event.status === "past_due" || event.status === "unpaid") {
    await run(
      db,
      `INSERT INTO notifications (id, user_id, title, body, href, created_at) VALUES (?, 'usr_coach', 'Payment failed', ?, ?, ?)`,
      nid("note"),
      `${event.clientId} needs a card update`,
      `/billing`,
      now,
    );
  }
}

export async function chasePeople(db: DB, day: string) {
  const rows = await all<{
    id: string;
    name: string;
    email: string;
    checkin_status: ChasePerson["status"];
    due_on: string | null;
  }>(
    db,
    `SELECT u.id, u.name, u.email, ck.status AS checkin_status, ck.due_on
     FROM users u
     JOIN clients c ON c.id = u.id
     LEFT JOIN checkins ck ON ck.id = (
       SELECT id FROM checkins WHERE client_id = u.id AND due_on <= ? ORDER BY due_on DESC LIMIT 1
     )
     WHERE u.deleted_at IS NULL AND u.role = 'client' AND c.status = 'active'`,
    day,
  );
  const sent = await all<{ client_id: string; kind: string }>(db, `SELECT client_id, kind FROM chase_log WHERE chase_date = ?`, day);
  const subs = await all<{ client_id: string; status: string }>(db, `SELECT client_id, status FROM subscriptions`);
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    status: row.checkin_status,
    dueOn: row.due_on,
    daysOverdue: row.due_on && row.due_on < day ? daysBetween(row.due_on, day) : 0,
    engagementBand: "good" as const,
    subscriptionStatus: subs.find((item) => item.client_id === row.id)?.status ?? null,
    sentToday: sent.filter((item) => item.client_id === row.id).map((item) => item.kind),
  }));
}

export async function recordChase(db: DB, day: string, actions: { clientId: string; kind: string; email: string; name: string; reason: string }[]) {
  for (const action of actions) {
    await run(db, `INSERT INTO chase_log (id, client_id, kind, chase_date) VALUES (?, ?, ?, ?) ON CONFLICT (client_id, kind, chase_date) DO NOTHING`, nid("chase"), action.clientId, action.kind, day);
    await run(db, `INSERT INTO outbox (id, kind, client_id, channel, payload, created_at) VALUES (?, ?, ?, 'email', ?, ?)`, nid("out"), action.kind, action.clientId, JSON.stringify({ email: action.email, name: action.name, reason: action.reason }), new Date().toISOString());
    if (action.kind === "at_risk" || action.kind === "payment_failed") {
      await run(db, `INSERT INTO notifications (id, user_id, title, body, href, created_at) VALUES (?, 'usr_coach', ?, ?, '/clients', ?)`, nid("note"), action.kind === "payment_failed" ? "Payment failed" : "Client needs a look", `${action.name}: ${action.reason}`, new Date().toISOString());
    }
  }
  return actions;
}

export async function runChase(db: DB, day?: string) {
  const todayValue = day ?? await seededToday(db);
  const settings = await get<{ reminder: string; remind_overdue_days: number; silent_after: number }>(db, `SELECT reminder, remind_overdue_days, silent_after FROM settings WHERE id = 'account'`);
  const people = await chasePeople(db, todayValue);
  const actions = planChase(people, todayValue, {
    remindOverdueDays: settings?.remind_overdue_days ?? 1,
    silentAfter: settings?.silent_after ?? 14,
    remindersOn: (settings?.reminder ?? "day_before") !== "off",
  });
  await recordChase(db, todayValue, actions);
  return actions;
}

export async function clientContact(db: DB, clientId: string) {
  return get<{ id: string; name: string; email: string }>(db, `SELECT id, name, email FROM users WHERE id = ? AND deleted_at IS NULL`, clientId);
}

export async function logOutbox(db: DB, kind: string, clientId: string | null, channel: string, payload: unknown) {
  await run(db, `INSERT INTO outbox (id, kind, client_id, channel, payload, created_at) VALUES (?, ?, ?, ?, ?, ?)`, nid("out"), kind, clientId, channel, JSON.stringify(payload), new Date().toISOString());
}
