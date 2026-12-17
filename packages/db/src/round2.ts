import { readFileSync } from "node:fs";
import path from "node:path";
import { CONSENT_VERSION, NotFound, addDays, assertCanMutate, assertCoach, daysBetween, presentTotals, sumLines, type FoodValues } from "@coach/shared";
import { nid, repoRoot, all, get, run, seedPasswordHash, type DB } from "./sql.js";
import { accountSettings, listClients, ValidationError, type Session } from "./store.js";
import { seededToday } from "./seed.js";

export async function reminderList(db: DB, actor: Session) {
  assertCoach(actor);
  assertCanMutate(actor);
  const settings = await accountSettings(db);
  const day = await seededToday(db);
  const overdueAfter = settings.remind_overdue_days ?? 1;
  const clients = await listClients(db, actor);
  const upcoming: { id: string; name: string; dueOn: string; reason: string }[] = [];
  const missed: { id: string; name: string; dueOn: string; daysLate: number }[] = [];
  for (const client of clients) {
    if (client.status !== "active" || !client.checkin) continue;
    const due = client.checkin.dueOn;
    const status = client.checkin.status;
    if (settings.reminder !== "off" && (status === "due" || status === "overdue" || due >= day)) {
      const soon = settings.reminder === "morning_of" ? due === day : due === day || due === addDays(day, 1);
      if (soon && (status === "due" || status === "overdue" || status === "submitted")) {
        upcoming.push({ id: client.id, name: client.name, dueOn: due, reason: due === day ? "Due today" : "Due tomorrow" });
      }
    }
    if (status === "overdue") {
      const daysLate = daysBetween(due, day);
      if (daysLate >= overdueAfter) missed.push({ id: client.id, name: client.name, dueOn: due, daysLate });
    }
  }
  return { day, reminder: settings.reminder, overdueAfter, upcoming, missed };
}

async function copyPlan(db: DB, templateId: string, clientId: string, nameSuffix: string) {
  const plan = await get<{ id: string; name: string; notes: string | null; tags: string }>(db, `SELECT id, name, notes, tags FROM nutrition_plans WHERE id = ? AND is_template = 1`, templateId);
  if (!plan) throw new NotFound("No such meal template");
  const planId = nid("plan");
  await run(db, `INSERT INTO nutrition_plans (id, name, client_id, is_template, status, notes, tags) VALUES (?, ?, ?, 0, 'active', ?, ?)`, planId, `${plan.name}${nameSuffix}`, clientId, plan.notes, plan.tags);
  const days = await all<{ id: string; name: string; sort: number; claimed_kcal: number | null; claimed_protein: number | null; claimed_carbs: number | null; claimed_fat: number | null; claimed_fibre: number | null }>(db, `SELECT * FROM plan_days WHERE plan_id = ? ORDER BY sort`, templateId);
  for (const day of days) {
    const dayId = nid("day");
    await run(db, `INSERT INTO plan_days (id, plan_id, name, sort, claimed_kcal, claimed_protein, claimed_carbs, claimed_fat, claimed_fibre) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, dayId, planId, day.name, day.sort, day.claimed_kcal, day.claimed_protein, day.claimed_carbs, day.claimed_fat, day.claimed_fibre);
    const meals = await all<{ id: string; name: string; sort: number }>(db, `SELECT * FROM meals WHERE day_id = ? ORDER BY sort`, day.id);
    for (const meal of meals) {
      const mealId = nid("meal");
      await run(db, `INSERT INTO meals (id, day_id, name, sort) VALUES (?, ?, ?, ?)`, mealId, dayId, meal.name, meal.sort);
      const foods = await all<{ food_id: string; amount: number; sort: number }>(db, `SELECT food_id, amount, sort FROM meal_foods WHERE meal_id = ? ORDER BY sort`, meal.id);
      for (const food of foods) {
        await run(db, `INSERT INTO meal_foods (id, meal_id, food_id, amount, sort) VALUES (?, ?, ?, ?, ?)`, nid("line"), mealId, food.food_id, food.amount, food.sort);
      }
    }
  }
  await run(db, `UPDATE clients SET nutrition_plan_id = ? WHERE id = ?`, planId, clientId);
  return planId;
}

async function copyProgramme(db: DB, templateId: string, clientId: string) {
  const programme = await get<{ id: string; name: string; focus: string | null; notes: string | null; tags: string }>(db, `SELECT id, name, focus, notes, tags FROM programmes WHERE id = ? AND is_template = 1`, templateId);
  if (!programme) throw new NotFound("No such training template");
  const programmeId = nid("prog");
  await run(db, `INSERT INTO programmes (id, name, client_id, is_template, focus, notes, tags) VALUES (?, ?, ?, 0, ?, ?, ?)`, programmeId, programme.name, clientId, programme.focus, programme.notes, programme.tags);
  const workouts = await all<{ id: string; name: string; weekday: number | null; sort: number }>(db, `SELECT * FROM workouts WHERE programme_id = ? ORDER BY sort`, templateId);
  for (const workout of workouts) {
    const workoutId = nid("wo");
    await run(db, `INSERT INTO workouts (id, programme_id, name, weekday, sort) VALUES (?, ?, ?, ?, ?)`, workoutId, programmeId, workout.name, workout.weekday, workout.sort);
    const exercises = await all<{ id: string; exercise_id: string; sort: number; note: string | null }>(db, `SELECT * FROM workout_exercises WHERE workout_id = ? ORDER BY sort`, workout.id);
    for (const exercise of exercises) {
      const linkId = nid("wx");
      await run(db, `INSERT INTO workout_exercises (id, workout_id, exercise_id, sort, note) VALUES (?, ?, ?, ?, ?)`, linkId, workoutId, exercise.exercise_id, exercise.sort, exercise.note);
      const sets = await all<{ set_number: number; reps_min: number | null; reps_max: number | null; rest_seconds: number | null; tempo: string | null; set_type: string }>(db, `SELECT * FROM exercise_sets WHERE workout_exercise_id = ? ORDER BY set_number`, exercise.id);
      for (const set of sets) {
        await run(db, `INSERT INTO exercise_sets (id, workout_exercise_id, set_number, reps_min, reps_max, rest_seconds, tempo, set_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, nid("set"), linkId, set.set_number, set.reps_min, set.reps_max, set.rest_seconds, set.tempo, set.set_type);
      }
    }
  }
  await run(db, `UPDATE clients SET programme_id = ? WHERE id = ?`, programmeId, clientId);
  return programmeId;
}

export async function assignNutritionTemplate(db: DB, actor: Session, clientId: string, templateId: string) {
  assertCoach(actor);
  assertCanMutate(actor);
  const client = await get(db, `SELECT id FROM clients WHERE id = ?`, clientId);
  if (!client) throw new NotFound("No such client");
  return copyPlan(db, templateId, clientId, "");
}

export async function assignProgrammeTemplate(db: DB, actor: Session, clientId: string, templateId: string) {
  assertCoach(actor);
  assertCanMutate(actor);
  const client = await get(db, `SELECT id FROM clients WHERE id = ?`, clientId);
  if (!client) throw new NotFound("No such client");
  return copyProgramme(db, templateId, clientId);
}

export async function copyCheckinQuestions(db: DB, actor: Session, fromId: string, toId: string) {
  assertCoach(actor);
  assertCanMutate(actor);
  const questions = await all<{ section: string; sort: number; question_key: string; label: string; help: string | null; type: string; required: number; config: string }>(db, `SELECT section, sort, question_key, label, help, type, required, config FROM checkin_questions WHERE template_id = ? ORDER BY sort`, fromId);
  const existing = new Set((await all<{ question_key: string }>(db, `SELECT question_key FROM checkin_questions WHERE template_id = ?`, toId)).map((row) => row.question_key));
  let added = 0;
  for (const question of questions) {
    if (existing.has(question.question_key)) continue;
    await run(db, `INSERT INTO checkin_questions (id, template_id, section, sort, question_key, label, help, type, required, config) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, nid("q"), toId, question.section, question.sort, question.question_key, question.label, question.help ?? "", question.type, question.required, question.config);
    added += 1;
  }
  return added;
}

type ImportClient = { name: string; email: string; goal?: string; sex?: string; startedOn?: string };
type ImportPack = {
  clients?: ImportClient[];
  mealPlans?: { clientEmail: string; templateName?: string; name?: string; days?: { name: string; meals: { name: string; foods: { name: string; amount: number }[] }[] }[] }[];
  programmes?: { clientEmail: string; templateName?: string; name?: string; workouts?: { name: string; weekday?: number; exercises: { name: string; sets?: number; reps?: number }[] }[] }[];
  supplements?: { clientEmail: string; name: string; items: { name: string; amount: string; timing?: string }[] }[];
  checkins?: { clientEmail: string; dueOn: string; weightKg?: number; status?: string }[];
  weights?: { clientEmail: string; date: string; kg: number }[];
};

function demoEmail(email: string) {
  const clean = email.trim().toLowerCase();
  if (!clean.endsWith("@demo.coachapp.test")) {
    throw new ValidationError("Import only accepts @demo.coachapp.test addresses. Real client files are not loaded.");
  }
  return clean;
}

async function clientIdByEmail(db: DB, email: string) {
  const row = await get<{ id: string }>(db, `SELECT id FROM users WHERE email = ? AND deleted_at IS NULL`, demoEmail(email));
  if (!row) throw new NotFound(`No demo client for ${email}`);
  return row.id;
}

async function ensureClient(db: DB, person: ImportClient, today: string) {
  const email = demoEmail(person.email);
  const existing = await get<{ id: string }>(db, `SELECT id FROM users WHERE email = ?`, email);
  if (existing) return existing.id;
  const id = nid("cli");
  await run(db, `INSERT INTO users (id, role, email, password_hash, name, consent_at, consent_version, created_at, demo_account) VALUES (?, 'client', ?, ?, ?, ?, ?, ?, 1)`, id, email, seedPasswordHash(), person.name.trim(), `${today}T09:00:00`, CONSENT_VERSION, `${today}T09:00:00`);
  await run(db, `INSERT INTO clients (id, coach_id, status, goal, sex, started_on, checkin_weekday, tags, payment_label, price_schedule, subscription_active, notes, target_steps, target_sleep, water_target_ml, posing) VALUES (?, 'usr_coach', 'active', ?, ?, ?, 2, 'Imported', 'Demo', 'monthly', 1, 'Imported from a sample file. Not a real client.', 8000, 7.5, 2500, 0)`, id, person.goal ?? null, person.sex ?? null, person.startedOn ?? today);
  await run(db, `INSERT INTO threads (id, client_id, coach_id) VALUES (?, ?, 'usr_coach')`, nid("thread"), id);
  return id;
}

async function foodByName(db: DB, name: string) {
  const food = await get<FoodValues & { id: string }>(db, `SELECT * FROM foods WHERE LOWER(name) = LOWER(?)`, name.trim());
  if (!food) throw new NotFound(`No library food named ${name}`);
  return food;
}

export async function importPack(db: DB, actor: Session, pack: ImportPack) {
  assertCoach(actor);
  assertCanMutate(actor);
  const today = await seededToday(db);
  const summary = { clients: 0, mealPlans: 0, programmes: 0, supplements: 0, checkins: 0, weights: 0 };
  await db.exec("BEGIN");
  try {
    for (const person of pack.clients ?? []) {
      const before = await get(db, `SELECT id FROM users WHERE email = ?`, demoEmail(person.email));
      await ensureClient(db, person, today);
      if (!before) summary.clients += 1;
    }
    for (const plan of pack.mealPlans ?? []) {
      const clientId = await clientIdByEmail(db, plan.clientEmail);
      if (plan.templateName) {
        const template = await get<{ id: string }>(db, `SELECT id FROM nutrition_plans WHERE is_template = 1 AND LOWER(name) = LOWER(?)`, plan.templateName);
        if (!template) throw new NotFound(`No meal template named ${plan.templateName}`);
        await copyPlan(db, template.id, clientId, "");
      } else if (plan.days?.length) {
        const planId = nid("plan");
        await run(db, `INSERT INTO nutrition_plans (id, name, client_id, is_template, status, notes, tags) VALUES (?, ?, ?, 0, 'active', 'Imported from a sample file.', 'Imported')`, planId, plan.name ?? "Imported plan", clientId);
        for (const [dayIndex, day] of plan.days.entries()) {
          const lines = [];
          for (const meal of day.meals) {
            for (const item of meal.foods) {
              const food = await foodByName(db, item.name);
              lines.push({ food, amount: item.amount });
            }
          }
          const totals = presentTotals(sumLines(lines.map((line) => ({ food: line.food, amount: line.amount }))));
          const dayId = nid("day");
          await run(db, `INSERT INTO plan_days (id, plan_id, name, sort, claimed_kcal, claimed_protein, claimed_carbs, claimed_fat, claimed_fibre) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, dayId, planId, day.name, dayIndex, totals.kcal, totals.protein, totals.carbs, totals.fat, totals.fibre);
          for (const [mealIndex, meal] of day.meals.entries()) {
            const mealId = nid("meal");
            await run(db, `INSERT INTO meals (id, day_id, name, sort) VALUES (?, ?, ?, ?)`, mealId, dayId, meal.name, mealIndex);
            for (const [foodIndex, item] of meal.foods.entries()) {
              const food = await foodByName(db, item.name);
              await run(db, `INSERT INTO meal_foods (id, meal_id, food_id, amount, sort) VALUES (?, ?, ?, ?, ?)`, nid("line"), mealId, food.id, item.amount, foodIndex);
            }
          }
        }
        await run(db, `UPDATE clients SET nutrition_plan_id = ? WHERE id = ?`, planId, clientId);
      }
      summary.mealPlans += 1;
    }
    for (const programme of pack.programmes ?? []) {
      const clientId = await clientIdByEmail(db, programme.clientEmail);
      if (programme.templateName) {
        const template = await get<{ id: string }>(db, `SELECT id FROM programmes WHERE is_template = 1 AND LOWER(name) = LOWER(?)`, programme.templateName);
        if (!template) throw new NotFound(`No programme template named ${programme.templateName}`);
        await copyProgramme(db, template.id, clientId);
      } else if (programme.workouts?.length) {
        const programmeId = nid("prog");
        await run(db, `INSERT INTO programmes (id, name, client_id, is_template, focus, notes, tags) VALUES (?, ?, ?, 0, 'Imported', 'Imported from a sample file.', 'Imported')`, programmeId, programme.name ?? "Imported programme", clientId);
        for (const [index, workout] of programme.workouts.entries()) {
          const workoutId = nid("wo");
          await run(db, `INSERT INTO workouts (id, programme_id, name, weekday, sort) VALUES (?, ?, ?, ?, ?)`, workoutId, programmeId, workout.name, workout.weekday ?? index, index);
          for (const [exerciseIndex, exercise] of workout.exercises.entries()) {
            let row = await get<{ id: string }>(db, `SELECT id FROM exercises WHERE LOWER(name) = LOWER(?)`, exercise.name);
            if (!row) {
              const id = nid("ex");
              await run(db, `INSERT INTO exercises (id, name, muscle, equipment, category) VALUES (?, ?, 'General', 'Various', 'Resistance')`, id, exercise.name.trim());
              row = { id };
            }
            const linkId = nid("wx");
            await run(db, `INSERT INTO workout_exercises (id, workout_id, exercise_id, sort, note) VALUES (?, ?, ?, ?, NULL)`, linkId, workoutId, row.id, exerciseIndex);
            const sets = exercise.sets ?? 3;
            for (let set = 1; set <= sets; set += 1) {
              const reps = exercise.reps ?? 10;
              await run(db, `INSERT INTO exercise_sets (id, workout_exercise_id, set_number, reps_min, reps_max, rest_seconds, tempo, set_type) VALUES (?, ?, ?, ?, ?, 90, '2-0-1-0', 'Working')`, nid("set"), linkId, set, reps, reps);
            }
          }
        }
        await run(db, `UPDATE clients SET programme_id = ? WHERE id = ?`, programmeId, clientId);
      }
      summary.programmes += 1;
    }
    for (const plan of pack.supplements ?? []) {
      const clientId = await clientIdByEmail(db, plan.clientEmail);
      const planId = nid("sup");
      await run(db, `INSERT INTO supplement_plans (id, name, client_id, is_template, notes) VALUES (?, ?, ?, 0, 'Imported from a sample file.')`, planId, plan.name, clientId);
      for (const [index, item] of plan.items.entries()) {
        let row = await get<{ id: string }>(db, `SELECT id FROM supplements WHERE LOWER(name) = LOWER(?)`, item.name);
        if (!row) {
          const id = nid("supp");
          await run(db, `INSERT INTO supplements (id, name, brand, category, unit) VALUES (?, ?, 'Demo', 'Imported', 'serving')`, id, item.name.trim());
          row = { id };
        }
        await run(db, `INSERT INTO supplement_items (id, plan_id, supplement_id, amount, timing, sort) VALUES (?, ?, ?, ?, ?, ?)`, nid("item"), planId, row.id, item.amount, item.timing ?? "", index);
      }
      await run(db, `UPDATE clients SET supplement_plan_id = ? WHERE id = ?`, planId, clientId);
      summary.supplements += 1;
    }
    for (const checkin of pack.checkins ?? []) {
      const clientId = await clientIdByEmail(db, checkin.clientEmail);
      const status = checkin.status === "submitted" ? "submitted" : "reviewed";
      await run(db, `INSERT INTO checkins (id, client_id, template_id, due_on, status, submitted_at, reviewed_at, weight_kg) VALUES (?, ?, 'tpl_checkin', ?, ?, ?, ?, ?)`, nid("chk"), clientId, checkin.dueOn, status, `${checkin.dueOn}T08:00:00`, status === "reviewed" ? `${checkin.dueOn}T12:00:00` : null, checkin.weightKg ?? null);
      summary.checkins += 1;
    }
    for (const weight of pack.weights ?? []) {
      const clientId = await clientIdByEmail(db, weight.clientEmail);
      await run(db, `INSERT INTO daily_logs (id, client_id, log_date, weight_kg) VALUES (?, ?, ?, ?) ON CONFLICT (client_id, log_date) DO UPDATE SET weight_kg = EXCLUDED.weight_kg`, nid("log"), clientId, weight.date, weight.kg);
      summary.weights += 1;
    }
    await db.exec("COMMIT");
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
  return summary;
}

export function sampleImportPack(): ImportPack {
  const file = path.join(repoRoot(), "fixtures", "sample-import.json");
  return JSON.parse(readFileSync(file, "utf8")) as ImportPack;
}
