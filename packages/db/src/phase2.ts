import { Forbidden, addDays, adherence, averageCaffeine, caffeineCutoff, caffeineNote, hydrationTotals, londonTime, mergeWearables, pastCutoff, presetFor, type AppleDay, type WearableDay } from "@coach/shared";
import { KNOWLEDGE } from "./knowledge.js";
import { all, get, nid, run, type DB } from "./sql.js";
import type { Session } from "./store.js";

const GUT_ID = "sup_gut_drink";
const GUT_TIMING = "First thing in the morning on waking";
const GUT_NOTES = "100ml warm water, juice of half a lemon, 50ml aloe vera juice, 10g L-glutamine, 1 tbsp apple cider vinegar (ACV).";

const POSES: Record<string, string> = {
  front: "/demo-poses/front-classic-week-2.jpg",
  side: "/demo-poses/side-chest.jpg",
  biceps: "/demo-poses/front-double-biceps.jpg",
};

export async function seedPhase2(db: DB, today: string) {
  await run(
    db,
    `INSERT INTO supplements (id, name, brand, category, unit, typical_dose, detail)
     VALUES (?, 'Gut Health and Hydration Drink', 'House', 'Digestion', 'serving', ?, ?)
     ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, typical_dose = EXCLUDED.typical_dose, detail = EXCLUDED.detail`,
    GUT_ID,
    GUT_TIMING,
    GUT_NOTES,
  );
  const clients = await all<{ id: string }>(db, `SELECT id FROM clients`);
  for (const client of clients) await ensureGutDrink(db, client.id);
  const articles = await get<{ n: number }>(db, `SELECT COUNT(*) AS n FROM knowledge_articles`);
  if ((articles?.n ?? 0) === 0) {
    for (const [index, [guide, title, body]] of KNOWLEDGE.entries()) {
      await run(db, `INSERT INTO knowledge_articles (id, guide, title, body, sort, published) VALUES (?, ?, ?, ?, ?, 1)`, `kb_${index + 1}`, guide, title, body, index);
    }
  }
  await run(db, `UPDATE clients SET water_target_ml = 4000 WHERE id IN ('cli_riley', 'cli_alex') AND water_target_ml = 3000`);
  await run(db, `UPDATE clients SET bottle_ml = 1000 WHERE id IN ('cli_riley', 'cli_alex') AND bottle_ml IS NULL`);
  await seedDrinks(db, today);
  await seedOura(db, today);
  await seedPoses(db);
}

export async function ensureGutDrink(db: DB, clientId: string) {
  await run(
    db,
    `INSERT INTO supplements (id, name, brand, category, unit, typical_dose, detail)
     VALUES (?, 'Gut Health and Hydration Drink', 'House', 'Digestion', 'serving', ?, ?)
     ON CONFLICT (id) DO NOTHING`,
    GUT_ID,
    GUT_TIMING,
    GUT_NOTES,
  );
  let planId = (await get<{ supplement_plan_id: string | null }>(db, `SELECT supplement_plan_id FROM clients WHERE id = ?`, clientId))?.supplement_plan_id ?? null;
  if (!planId) {
    planId = `sup_plan_${clientId}`;
    await run(db, `INSERT INTO supplement_plans (id, name, client_id, is_template) VALUES (?, 'Daily stack', ?, 0) ON CONFLICT (id) DO NOTHING`, planId, clientId);
    await run(db, `UPDATE clients SET supplement_plan_id = ? WHERE id = ? AND supplement_plan_id IS NULL`, planId, clientId);
    planId = (await get<{ supplement_plan_id: string | null }>(db, `SELECT supplement_plan_id FROM clients WHERE id = ?`, clientId))?.supplement_plan_id ?? planId;
  }
  const found = await get(db, `SELECT id FROM supplement_items WHERE plan_id = ? AND supplement_id = ?`, planId, GUT_ID);
  if (found) return;
  const sort = (await get<{ n: number }>(db, `SELECT COALESCE(MAX(sort), -1) + 1 AS n FROM supplement_items WHERE plan_id = ?`, planId))?.n ?? 0;
  await run(
    db,
    `INSERT INTO supplement_items (id, plan_id, supplement_id, amount, timing, sort, notes) VALUES (?, ?, ?, '1 serving', ?, ?, ?)`,
    `gut_${clientId}`,
    planId,
    GUT_ID,
    GUT_TIMING,
    sort,
    GUT_NOTES,
  );
}

async function seedDrinks(db: DB, today: string) {
  const samples: [string, string, string, number, number][] = [
    ["cli_riley", today, "coffee", 250, 95],
    ["cli_riley", today, "tea", 250, 45],
    ["cli_riley", today, "water", 750, 0],
    ["cli_alex", today, "coffee", 250, 95],
    ["cli_alex", today, "water", 1000, 0],
  ];
  for (let ago = 1; ago <= 6; ago += 1) {
    const date = addDays(today, -ago);
    samples.push(["cli_riley", date, "coffee", 250, 95]);
    samples.push(["cli_alex", date, "water", 1500, 0]);
  }
  for (const [clientId, date, kind, ml, caffeine] of samples) {
    const id = `drink_${clientId}_${date}_${kind}`;
    const existing = await get(db, `SELECT id FROM drink_logs WHERE id = ?`, id);
    if (existing) continue;
    await run(
      db,
      `INSERT INTO drink_logs (id, client_id, log_date, kind, ml, caffeine_mg, electrolytes, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
      id,
      clientId,
      date,
      kind,
      ml,
      caffeine,
      `${date}T08:30:00`,
    );
  }
}

async function seedOura(db: DB, today: string) {
  for (const clientId of ["cli_alex", "cli_riley"]) {
    await run(
      db,
      `INSERT INTO wearable_connections (client_id, provider, status, connected_at) VALUES (?, 'oura', 'mock', ?)
       ON CONFLICT (client_id, provider) DO NOTHING`,
      clientId,
      `${today}T07:00:00`,
    );
    for (let ago = 0; ago < 7; ago += 1) {
      const date = addDays(today, -ago);
      const id = `oura_${clientId}_${date}`;
      const readiness = clientId === "cli_alex" ? 84 - ago : 79 - (ago % 3);
      await run(
        db,
        `INSERT INTO wearable_days (id, client_id, provider, log_date, readiness, sleep_score, sleep_hours, hrv_ms, resting_hr, steps, temp_deviation)
         VALUES (?, ?, 'oura', ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (client_id, provider, log_date) DO NOTHING`,
        id,
        clientId,
        date,
        readiness,
        readiness + 2,
        7.4,
        clientId === "cli_alex" ? 52 : 46,
        clientId === "cli_alex" ? 51 : 54,
        9000 + ago * 120,
        0.1,
      );
    }
  }
}

async function seedPoses(db: DB) {
  const rows = await all<{ id: string }>(db, `SELECT id FROM checkins WHERE client_id = 'cli_alex' AND status IN ('submitted', 'reviewed') ORDER BY due_on DESC LIMIT 2`);
  const latest = rows[0];
  const previous = rows[1];
  if (!latest) return;
  for (const [pose, path] of Object.entries(POSES)) {
    const photo = await get<{ id: string }>(db, `SELECT id FROM checkin_photos WHERE checkin_id = ? AND pose = ?`, latest.id, pose);
    if (photo) {
      await run(db, `UPDATE checkin_photos SET image_data = ?, svg = NULL WHERE id = ?`, path, photo.id);
    } else {
      await run(db, `INSERT INTO checkin_photos (id, checkin_id, pose, svg, image_data) VALUES (?, ?, ?, NULL, ?)`, `pic_${latest.id}_${pose}`, latest.id, pose, path);
    }
  }
  if (previous) {
    await run(db, `UPDATE checkin_photos SET image_data = '/demo-poses/front-classic-week-1.jpg', svg = NULL WHERE checkin_id = ? AND pose = 'front'`, previous.id);
  }
}

function assertClient(actor: Session) {
  if (!actor.clientId || actor.viewOnly) throw new Forbidden("Client only");
}

export async function logDrink(db: DB, actor: Session, input: { kind?: string; ml?: number; electrolytes?: boolean }, today: string) {
  assertClient(actor);
  const kind = String(input.kind ?? "water");
  const preset = presetFor(kind);
  const ml = preset ? preset.ml : Math.round(Number(input.ml));
  const caffeineMg = preset ? preset.caffeineMg : 0;
  if (!preset && kind !== "water") return { error: "That drink is not on the list." };
  if (!(ml > 0) || ml > 3000) return { error: "Enter a drink between 1 and 3000 ml." };
  await run(
    db,
    `INSERT INTO drink_logs (id, client_id, log_date, kind, ml, caffeine_mg, electrolytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    nid("drink"),
    actor.clientId,
    today,
    preset ? preset.kind : "water",
    ml,
    caffeineMg,
    input.electrolytes ? 1 : 0,
    new Date().toISOString(),
  );
  return hydrationFor(db, actor.clientId!, today);
}

export async function undoDrink(db: DB, actor: Session, today: string) {
  assertClient(actor);
  const last = await get<{ id: string }>(db, `SELECT id FROM drink_logs WHERE client_id = ? AND log_date = ? ORDER BY created_at DESC, id DESC LIMIT 1`, actor.clientId, today);
  if (last) await run(db, `DELETE FROM drink_logs WHERE id = ? AND client_id = ?`, last.id, actor.clientId);
  return hydrationFor(db, actor.clientId!, today);
}

export async function saveBottle(db: DB, actor: Session, ml: number, today: string) {
  assertClient(actor);
  const size = Math.round(ml);
  if (!(size >= 100) || size > 3000) return { error: "A bottle sits between 100 and 3000 ml." };
  await run(db, `UPDATE clients SET bottle_ml = ? WHERE id = ?`, size, actor.clientId);
  return hydrationFor(db, actor.clientId!, today);
}

export async function saveHydrationPrefs(db: DB, actor: Session, clientId: string, input: { litres: number; countFluids: boolean }) {
  if (actor.role !== "coach" || actor.viewOnly) throw new Forbidden("Coach only");
  const ml = Math.round(Number(input.litres) * 1000);
  if (!(ml >= 500) || ml > 10000) throw new Forbidden("Set the water target between 0.5 and 10 litres.");
  await run(db, `UPDATE clients SET water_target_ml = ?, count_fluids = ? WHERE id = ?`, ml, input.countFluids ? 1 : 0, clientId);
}

export async function hydrationFor(db: DB, clientId: string, today: string, clock = londonTime(new Date())) {
  const client = await get<{ water_target_ml: number; count_fluids: number; bottle_ml: number | null }>(db, `SELECT water_target_ml, count_fluids, bottle_ml FROM clients WHERE id = ?`, clientId);
  const schedule = await get<{ sleep_time: string }>(db, `SELECT sleep_time FROM meal_schedules WHERE client_id = ?`, clientId);
  const countFluids = (client?.count_fluids ?? 1) === 1;
  const targetMl = client?.water_target_ml ?? 4000;
  const from = addDays(today, -6);
  const logs = await all<{ id: string; log_date: string; kind: string; ml: number; caffeine_mg: number; electrolytes: number; created_at: string }>(
    db,
    `SELECT id, log_date, kind, ml, caffeine_mg, electrolytes, created_at FROM drink_logs WHERE client_id = ? AND log_date >= ? AND log_date <= ? ORDER BY created_at`,
    clientId,
    from,
    today,
  );
  const todayLogs = logs.filter((log) => log.log_date === today);
  const totals = hydrationTotals(todayLogs.map((log) => ({ kind: log.kind, ml: log.ml, caffeineMg: log.caffeine_mg })), countFluids);
  const byDay = new Map<string, number>();
  for (let ago = 6; ago >= 0; ago -= 1) byDay.set(addDays(today, -ago), 0);
  for (const log of logs) byDay.set(log.log_date, (byDay.get(log.log_date) ?? 0) + log.caffeine_mg);
  const cutoff = caffeineCutoff(schedule?.sleep_time ?? "23:00");
  const late = pastCutoff(clock, cutoff);
  const last = todayLogs.at(-1);
  await cacheWater(db, clientId, today, totals.ml);
  return {
    targetMl,
    countFluids,
    bottleMl: client?.bottle_ml ?? null,
    ml: totals.ml,
    caffeineMg: totals.caffeineMg,
    adherence: adherence(totals.ml, targetMl),
    averageCaffeine: averageCaffeine([...byDay.values()]),
    cutoff,
    late,
    note: caffeineNote(cutoff, late),
    last: last ? { id: last.id, kind: last.kind, ml: last.ml, label: last.kind === "water" ? `${last.ml} ml` : (presetFor(last.kind)?.label ?? last.kind) } : null,
    week: [...byDay.entries()].map(([date, caffeine]) => ({
      date,
      caffeineMg: caffeine,
      ml: hydrationTotals(logs.filter((log) => log.log_date === date).map((log) => ({ kind: log.kind, ml: log.ml, caffeineMg: log.caffeine_mg })), countFluids).ml,
    })),
  };
}

export async function recoveryFor(db: DB, clientId: string, today: string) {
  const ouraRow = await get<{ readiness: number | null; sleep_score: number | null; sleep_hours: number | null; hrv_ms: number | null; resting_hr: number | null; steps: number | null; temp_deviation: number | null }>(
    db,
    `SELECT readiness, sleep_score, sleep_hours, hrv_ms, resting_hr, steps, temp_deviation FROM wearable_days WHERE client_id = ? AND provider = 'oura' AND log_date = ?`,
    clientId,
    today,
  );
  const connection = await get<{ status: string }>(db, `SELECT status FROM wearable_connections WHERE client_id = ? AND provider = 'oura'`, clientId);
  const daily = await get<{ steps: number | null; sleep_hours: number | null; resting_hr: number | null; health_source: string | null }>(
    db,
    `SELECT steps, sleep_hours, resting_hr, health_source FROM daily_logs WHERE client_id = ? AND log_date = ?`,
    clientId,
    today,
  );
  const appleSource = daily?.health_source === "health-connect" ? "health-connect" : "apple-health";
  const apple: AppleDay | null = daily ? { steps: daily.steps, sleepHours: daily.sleep_hours, restingHr: daily.resting_hr } : null;
  const oura: WearableDay | null = ouraRow
    ? { readiness: ouraRow.readiness, sleepScore: ouraRow.sleep_score, sleepHours: ouraRow.sleep_hours, hrvMs: ouraRow.hrv_ms, restingHr: ouraRow.resting_hr, steps: ouraRow.steps, tempDeviation: ouraRow.temp_deviation }
    : null;
  const useApple = apple && (apple.steps != null || apple.sleepHours != null || apple.restingHr != null) ? apple : null;
  const merged = mergeWearables(connection ? oura : null, useApple, appleSource);
  const series = await all<{ log_date: string; readiness: number | null; sleep_score: number | null }>(
    db,
    `SELECT log_date, readiness, sleep_score FROM wearable_days WHERE client_id = ? AND provider = 'oura' AND log_date <= ? ORDER BY log_date`,
    clientId,
    today,
  );
  return {
    connected: Boolean(connection),
    mode: connection?.status === "live" ? "live" : connection ? "mock" : "off",
    day: merged,
    series: series.map((row) => ({ date: row.log_date, readiness: row.readiness, sleepScore: row.sleep_score })),
  };
}

export async function setOuraConnection(db: DB, actor: Session, connected: boolean, today: string) {
  assertClient(actor);
  if (!connected) {
    await run(db, `DELETE FROM wearable_connections WHERE client_id = ? AND provider = 'oura'`, actor.clientId);
    return recoveryFor(db, actor.clientId!, today);
  }
  await run(
    db,
    `INSERT INTO wearable_connections (client_id, provider, status, connected_at) VALUES (?, 'oura', 'mock', ?)
     ON CONFLICT (client_id, provider) DO UPDATE SET status = 'mock'`,
    actor.clientId,
    new Date().toISOString(),
  );
  return recoveryFor(db, actor.clientId!, today);
}

export async function saveOuraToken(db: DB, clientId: string, accessToken: string, refreshToken: string | null) {
  await run(
    db,
    `INSERT INTO wearable_connections (client_id, provider, status, access_token, refresh_token, connected_at) VALUES (?, 'oura', 'live', ?, ?, ?)
     ON CONFLICT (client_id, provider) DO UPDATE SET status = 'live', access_token = EXCLUDED.access_token, refresh_token = EXCLUDED.refresh_token`,
    clientId,
    accessToken,
    refreshToken,
    new Date().toISOString(),
  );
}

export async function listKnowledge(db: DB, query = "", guide = "") {
  const needle = `%${query.trim().toLowerCase()}%`;
  const rows = await all<{ id: string; guide: string; title: string; body: string; sort: number }>(
    db,
    `SELECT id, guide, title, body, sort FROM knowledge_articles WHERE published = 1 AND (? = '' OR lower(title) LIKE ? OR lower(body) LIKE ? OR lower(guide) LIKE ?) ORDER BY sort`,
    query.trim(),
    needle,
    needle,
    needle,
  );
  return guide ? rows.filter((row) => row.guide === guide) : rows;
}

export function poseHref(image: string | null | undefined): string | null {
  return image?.startsWith("/") ? image : null;
}

async function cacheWater(db: DB, clientId: string, date: string, ml: number) {
  const existing = await get<{ id: string; water_ml: number | null }>(db, `SELECT id, water_ml FROM daily_logs WHERE client_id = ? AND log_date = ?`, clientId, date);
  if (existing) {
    if (existing.water_ml !== ml) await run(db, `UPDATE daily_logs SET water_ml = ? WHERE id = ?`, ml, existing.id);
    return;
  }
  if (ml <= 0) return;
  await run(db, `INSERT INTO daily_logs (id, client_id, log_date, water_ml) VALUES (?, ?, ?, ?)`, `day_${clientId}_${date}`, clientId, date, ml);
}

/** Drink logs are the water total. A typed number on the daily form adds or trims water entries until the totals match. */
export async function setWaterTotal(db: DB, clientId: string, date: string, desiredMl: number) {
  const desired = Math.max(0, Math.min(10000, Math.round(desiredMl)));
  const client = await get<{ count_fluids: number }>(db, `SELECT count_fluids FROM clients WHERE id = ?`, clientId);
  const countFluids = (client?.count_fluids ?? 1) === 1;
  const logs = await all<{ id: string; kind: string; ml: number; caffeine_mg: number }>(
    db,
    `SELECT id, kind, ml, caffeine_mg FROM drink_logs WHERE client_id = ? AND log_date = ? ORDER BY created_at, id`,
    clientId,
    date,
  );
  let current = hydrationTotals(logs.map((log) => ({ kind: log.kind, ml: log.ml, caffeineMg: log.caffeine_mg })), countFluids).ml;
  if (desired > current) {
    await run(
      db,
      `INSERT INTO drink_logs (id, client_id, log_date, kind, ml, caffeine_mg, electrolytes, created_at) VALUES (?, ?, ?, 'water', ?, 0, 0, ?)`,
      nid("drink"),
      clientId,
      date,
      desired - current,
      new Date().toISOString(),
    );
  } else if (desired < current) {
    let extra = current - desired;
    const waters = logs.filter((log) => log.kind === "water").reverse();
    for (const row of waters) {
      if (extra <= 0) break;
      if (row.ml <= extra) {
        await run(db, `DELETE FROM drink_logs WHERE id = ? AND client_id = ?`, row.id, clientId);
        extra -= row.ml;
      } else {
        await run(db, `UPDATE drink_logs SET ml = ? WHERE id = ? AND client_id = ?`, row.ml - extra, row.id, clientId);
        extra = 0;
      }
    }
  }
  return hydrationFor(db, clientId, date);
}
