import {
  DEMO_NUDGE_CLOCK,
  Forbidden,
  LOW_WATER_ML,
  NUDGE_COPY,
  PILLAR_LABEL,
  addDays,
  habitQuiet,
  hydrationTotals,
  planNudges,
  ratio,
  weekdayMon0,
  type NudgePlan,
  type Pillar,
  type PillarSnapshot,
} from "@coach/shared";
import { all, get, nid, run, type DB } from "./sql.js";
import type { Session } from "./store.js";

const PROOF = ["cli_alex", "cli_taylor", "cli_quinn"];

type Person = {
  id: string;
  name: string;
  paused: number;
  wake: string | null;
  sleep: string | null;
  target: number;
  countFluids: number;
};

export type AdaptiveRow = NudgePlan & {
  id: string;
  name: string;
  paused: boolean;
  pills: { pillar: Pillar; label: string; rolling: number; metToday: boolean; quiet: boolean }[];
};

async function people(db: DB): Promise<Person[]> {
  return all<Person>(
    db,
    `SELECT u.id, u.name, c.adaptive_paused AS paused, m.wake_time AS wake, m.sleep_time AS sleep,
            c.water_target_ml AS target, c.count_fluids AS "countFluids"
     FROM users u
     JOIN clients c ON c.id = u.id
     LEFT JOIN meal_schedules m ON m.client_id = u.id
     WHERE u.deleted_at IS NULL AND u.role = 'client' AND c.status = 'active'
     ORDER BY u.name`,
  );
}

function waterMl(drinks: { kind: string; ml: number; caffeine_mg: number }[], daily: number | null, countFluids: boolean): number {
  if (drinks.length > 0) return hydrationTotals(drinks.map((row) => ({ kind: row.kind, ml: row.ml, caffeineMg: row.caffeine_mg })), countFluids).ml;
  return daily ?? 0;
}

export async function adaptiveBoard(db: DB, today: string, clock = DEMO_NUDGE_CLOCK): Promise<AdaptiveRow[]> {
  const roster = await people(db);
  const from = addDays(today, -6);
  const days = Array.from({ length: 7 }, (_, index) => addDays(from, index));
  const rows: AdaptiveRow[] = [];
  for (const person of roster) {
    const food = new Set((await all<{ log_date: string }>(db, `SELECT DISTINCT log_date FROM food_logs WHERE client_id = ? AND log_date >= ? AND log_date <= ?`, person.id, from, today)).map((row) => row.log_date));
    const drinks = await all<{ log_date: string; kind: string; ml: number; caffeine_mg: number }>(
      db,
      `SELECT log_date, kind, ml, caffeine_mg FROM drink_logs WHERE client_id = ? AND log_date >= ? AND log_date <= ?`,
      person.id,
      from,
      today,
    );
    const daily = await all<{ log_date: string; water_ml: number | null }>(db, `SELECT log_date, water_ml FROM daily_logs WHERE client_id = ? AND log_date >= ? AND log_date <= ?`, person.id, from, today);
    const dailyWater = new Map(daily.map((row) => [row.log_date, row.water_ml]));
    const trained = new Set((await all<{ log_date: string }>(db, `SELECT log_date FROM workout_logs WHERE client_id = ? AND log_date >= ? AND log_date <= ?`, person.id, from, today)).map((row) => row.log_date));
    const weekdays = new Set((await all<{ weekday: number | null }>(
      db,
      `SELECT w.weekday FROM workouts w JOIN clients c ON c.programme_id = w.programme_id WHERE c.id = ? AND w.weekday IS NOT NULL`,
      person.id,
    )).map((row) => row.weekday).filter((day): day is number => day != null));
    const supplements = new Set((await all<{ log_date: string }>(
      db,
      `SELECT log_date FROM supplement_logs WHERE client_id = ? AND supplement_id = 'sup_gut_drink' AND log_date >= ? AND log_date <= ?`,
      person.id,
      from,
      today,
    )).map((row) => row.log_date));
    const checkins = await all<{ due_on: string; status: string }>(
      db,
      `SELECT due_on, status FROM checkins WHERE client_id = ? AND due_on >= ? AND due_on <= ?`,
      person.id,
      from,
      today,
    );
    const latest = await get<{ due_on: string; status: string }>(db, `SELECT due_on, status FROM checkins WHERE client_id = ? AND due_on <= ? ORDER BY due_on DESC LIMIT 1`, person.id, today);
    const countFluids = person.countFluids !== 0;
    const mlOn = (date: string) => waterMl(drinks.filter((row) => row.log_date === date), dailyWater.get(date) ?? null, countFluids);
    const scheduled = days.filter((date) => weekdays.has(weekdayMon0(date)));
    const trainingToday = weekdays.has(weekdayMon0(today));
    const checkinHit = (status: string) => status === "submitted" || status === "reviewed";
    const overdueNow = Boolean(latest && (latest.status === "overdue" || latest.status === "missed" || (latest.due_on < today && latest.status === "due")));
    const checkinRolling = checkins.length
      ? ratio(checkins.filter((row) => checkinHit(row.status)).length, checkins.length)
      : overdueNow ? 0 : 1;
    const snapshots: PillarSnapshot[] = [
      { pillar: "checkin", rolling: checkinRolling, metToday: !overdueNow, applicable: true },
      { pillar: "meals", rolling: ratio(days.filter((date) => food.has(date)).length, days.length), metToday: food.has(today), applicable: true },
      { pillar: "water", rolling: ratio(days.filter((date) => mlOn(date) >= LOW_WATER_ML).length, days.length), metToday: mlOn(today) >= LOW_WATER_ML, applicable: true },
      {
        pillar: "training",
        rolling: ratio(scheduled.filter((date) => trained.has(date)).length, scheduled.length),
        metToday: !trainingToday || trained.has(today),
        applicable: trainingToday,
      },
      { pillar: "supplements", rolling: ratio(days.filter((date) => supplements.has(date)).length, days.length), metToday: supplements.has(today), applicable: true },
    ];
    const sent = (await all<{ pillar: string }>(db, `SELECT pillar FROM adaptive_nudge_log WHERE client_id = ? AND log_date = ?`, person.id, today)).map((row) => row.pillar as Pillar);
    const plan = planNudges({
      pillars: snapshots,
      clock,
      wake: person.wake ?? "08:00",
      sleep: person.sleep ?? "23:00",
      paused: person.paused === 1,
      sentToday: sent,
    });
    rows.push({
      ...plan,
      id: person.id,
      name: person.name,
      paused: person.paused === 1,
      pills: snapshots.map((item) => ({
        pillar: item.pillar,
        label: PILLAR_LABEL[item.pillar],
        rolling: item.rolling,
        metToday: item.metToday,
        quiet: habitQuiet(item),
      })),
    });
  }
  const rank = (id: string) => {
    const index = PROOF.indexOf(id);
    return index === -1 ? PROOF.length : index;
  };
  return rows.sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name));
}

export async function adaptiveFor(db: DB, clientId: string, today: string, clock = DEMO_NUDGE_CLOCK) {
  const board = await adaptiveBoard(db, today, clock);
  return board.find((row) => row.id === clientId) ?? null;
}

export async function setAdaptivePaused(db: DB, actor: Session, clientId: string, paused: boolean) {
  if (actor.role !== "coach" || actor.viewOnly) throw new Forbidden("Coach only");
  await run(db, `UPDATE clients SET adaptive_paused = ? WHERE id = ?`, paused ? 1 : 0, clientId);
}

export async function logSupplement(db: DB, actor: Session, today: string, supplementId = "sup_gut_drink") {
  if (!actor.clientId || actor.viewOnly) throw new Forbidden("Client only");
  const id = `suplog_${actor.clientId}_${today}_${supplementId}`;
  const existing = await get(db, `SELECT id FROM supplement_logs WHERE id = ?`, id);
  if (!existing) {
    await run(
      db,
      `INSERT INTO supplement_logs (id, client_id, log_date, supplement_id, created_at) VALUES (?, ?, ?, ?, ?)`,
      id,
      actor.clientId,
      today,
      supplementId,
      new Date().toISOString(),
    );
  }
  return { ok: true };
}

export type AdaptiveSend = { clientId: string; name: string; pillar: Pillar; title: string; body: string; status: "sent" | "duplicate" };

export async function runAdaptiveNudges(db: DB, today: string, clock = DEMO_NUDGE_CLOCK) {
  const board = await adaptiveBoard(db, today, clock);
  const sent: AdaptiveSend[] = [];
  const duplicates: AdaptiveSend[] = [];
  let held = 0;
  for (const person of board) {
    if (person.mode === "held" || person.mode === "paused") {
      held += 1;
      continue;
    }
    for (const pillar of person.open) {
      const copy = NUDGE_COPY[pillar];
      const id = `nudge_${person.id}_${today}_${pillar}`;
      const existing = await get(db, `SELECT id FROM adaptive_nudge_log WHERE client_id = ? AND log_date = ? AND pillar = ?`, person.id, today, pillar);
      if (existing) {
        duplicates.push({ clientId: person.id, name: person.name, pillar, title: copy.title, body: copy.body, status: "duplicate" });
        continue;
      }
      if (!person.sends.includes(pillar)) continue;
      await run(
        db,
        `INSERT INTO adaptive_nudge_log (id, client_id, log_date, pillar, title, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        id,
        person.id,
        today,
        pillar,
        copy.title,
        copy.body,
        new Date().toISOString(),
      );
      await run(
        db,
        `INSERT INTO notifications (id, user_id, title, body, href, created_at) VALUES (?, ?, ?, ?, '/plan', ?)`,
        nid("note"),
        person.id,
        copy.title,
        copy.body,
        new Date().toISOString(),
      );
      sent.push({ clientId: person.id, name: person.name, pillar, title: copy.title, body: copy.body, status: "sent" });
    }
  }
  return { sent, duplicates, held, board };
}

async function ensureSchedule(db: DB, clientId: string) {
  const existing = await get(db, `SELECT client_id FROM meal_schedules WHERE client_id = ?`, clientId);
  if (!existing) await run(db, `INSERT INTO meal_schedules (client_id, wake_time, sleep_time, meal_count) VALUES (?, '08:00', '23:00', 4)`, clientId);
}

async function ensureWorkout(db: DB, clientId: string, today: string) {
  const workout = await get<{ id: string; name: string }>(
    db,
    `SELECT w.id, w.name FROM workouts w JOIN clients c ON c.programme_id = w.programme_id WHERE c.id = ? AND w.weekday = ? LIMIT 1`,
    clientId,
    weekdayMon0(today),
  );
  if (!workout) return;
  const id = `wlog_adapt_${clientId}_${today}`;
  const existing = await get(db, `SELECT id FROM workout_logs WHERE client_id = ? AND log_date = ?`, clientId, today);
  if (existing) return;
  await run(db, `INSERT INTO workout_logs (id, client_id, log_date, workout_id, workout_name) VALUES (?, ?, ?, ?, ?)`, id, clientId, today, workout.id, workout.name);
}

async function ensureMeals(db: DB, clientId: string, today: string) {
  const food = await get<{ id: string }>(db, `SELECT id FROM foods ORDER BY id LIMIT 1`);
  if (!food) return;
  for (const meal of ["Meal 1", "Meal 2", "Meal 3"]) {
    const id = `flog_adapt_${clientId}_${today}_${meal.replace(" ", "")}`;
    const existing = await get(db, `SELECT id FROM food_logs WHERE id = ?`, id);
    if (existing) continue;
    await run(db, `INSERT INTO food_logs (id, client_id, log_date, meal_name, food_id, amount) VALUES (?, ?, ?, ?, ?, 100)`, id, clientId, today, meal, food.id);
  }
}

async function ensureGut(db: DB, clientId: string, today: string) {
  const id = `suplog_${clientId}_${today}_sup_gut_drink`;
  const existing = await get(db, `SELECT id FROM supplement_logs WHERE id = ?`, id);
  if (existing) return;
  await run(db, `INSERT INTO supplement_logs (id, client_id, log_date, supplement_id, created_at) VALUES (?, ?, ?, 'sup_gut_drink', ?)`, id, clientId, today, `${today}T08:05:00`);
}

/** Alex is consistent. Taylor has missed meals. Quinn has missed water. */
export async function seedAdaptive(db: DB, today: string) {
  const from = addDays(today, -6);
  for (const clientId of ["cli_alex", "cli_taylor", "cli_quinn"]) await ensureSchedule(db, clientId);
  await run(db, `DELETE FROM food_logs WHERE client_id = 'cli_taylor' AND log_date >= ? AND log_date <= ?`, from, today);
  await run(db, `UPDATE daily_logs SET water_ml = 0 WHERE client_id = 'cli_quinn' AND log_date >= ? AND log_date <= ?`, from, today);
  await run(db, `DELETE FROM drink_logs WHERE client_id = 'cli_quinn' AND log_date >= ? AND log_date <= ?`, from, today);
  await ensureMeals(db, "cli_alex", today);
  await ensureWorkout(db, "cli_alex", today);
  await ensureGut(db, "cli_alex", today);
  await ensureWorkout(db, "cli_taylor", today);
  await ensureGut(db, "cli_taylor", today);
  const taylorWater = `drink_cli_taylor_${today}_water`;
  const water = await get(db, `SELECT id FROM drink_logs WHERE id = ?`, taylorWater);
  if (!water) {
    await run(
      db,
      `INSERT INTO drink_logs (id, client_id, log_date, kind, ml, caffeine_mg, electrolytes, created_at) VALUES (?, 'cli_taylor', ?, 'water', 1000, 0, 0, ?)`,
      taylorWater,
      today,
      `${today}T08:20:00`,
    );
  }
  await ensureMeals(db, "cli_quinn", today);
  await ensureWorkout(db, "cli_quinn", today);
  await ensureGut(db, "cli_quinn", today);
}
