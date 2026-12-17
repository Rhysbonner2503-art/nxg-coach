import { randomBytes } from "node:crypto";
import { APP_NAME, Forbidden, NotFound, addDays, addTotals, assertCanMutate, assertCanReadClient, assertCoach, canReadClient, canReadProtocol, checkPlan, daysBetween, emptyTotals, engagementScore, formatAmount, formatPretty, composeFeedback, canonicalKcal, hydrationTotals, labelKcalDrift, mondayOf, presentTotals, riskFlags, round1, scaleFood, sumLines, weekdayMon0, weeklyAverages, weeklyMg, weighingWarning, windowStats, type Actor, type DayInput, type FoodValues, type PlanCheck, CONSENT_VERSION, } from "@coach/shared";
import type { Pose } from "./poses.js";
import { seededToday } from "./seed.js";
import { mediaUrl } from "./sign.js";
import { cycleBundle, cycleView, guideFor, mealSchedule } from "./sprint.js";
import { demoLoginEnabled } from "@coach/shared";
import { all, get, hashPassword, nid, run, verifyPassword, type DB } from "./sql.js";
export class ValidationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "ValidationError";
    }
}
export type Session = Actor & {
    name: string;
};
type FoodRow = FoodValues & {
    barcode: string | null;
    check_status: string | null;
    notes: string | null;
};
const MEASUREMENT_KEYS = ["neck", "shoulders", "chest", "arm_left", "arm_right", "forearm_left", "forearm_right", "waist", "hips", "glutes", "thigh_left", "thigh_right", "calf_left", "calf_right"] as const;
function token(): string {
    return randomBytes(24).toString("hex");
}
async function today(db: DB): Promise<string> {
    return seededToday(db);
}
export async function sessionFromToken(db: DB, value: string | undefined | null) {
    if (!value)
        return null;
    const row = await get<{
        id: string;
        role: "coach" | "client";
        name: string;
        view_only: number;
        deleted_at: string | null;
    }>(db, `SELECT u.id, u.role, u.name, s.view_only, u.deleted_at
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`, value);
    if (!row || row.deleted_at)
        return null;
    return {
        id: row.id,
        role: row.role,
        name: row.name,
        clientId: row.role === "client" ? row.id : null,
        viewOnly: row.view_only === 1,
    };
}
export async function login(db: DB, email: string, password: string) {
    const user = await get<{
        id: string;
        role: "coach" | "client";
        name: string;
        password_hash: string;
        demo_account: number;
    }>(db, `SELECT id, role, name, password_hash, demo_account FROM users WHERE email = ? AND deleted_at IS NULL`, email.trim().toLowerCase());
    if (!user || !verifyPassword(password, user.password_hash))
        return null;
    if (user.demo_account === 1 && !demoLoginEnabled())
        return null;
    const value = token();
    await run(db, `INSERT INTO sessions (token, user_id, view_only, created_at) VALUES (?, ?, 0, ?)`, value, user.id, new Date().toISOString());
    return {
        token: value,
        session: { id: user.id, role: user.role, name: user.name, clientId: user.role === "client" ? user.id : null, viewOnly: false },
    };
}
export async function logout(db: DB, value: string) {
    await run(db, `DELETE FROM sessions WHERE token = ?`, value);
}
export async function createViewAs(db: DB, actor: Session, clientId: string) {
    assertCoach(actor);
    const client = await get(db, `SELECT id FROM clients WHERE id = ?`, clientId);
    if (!client)
        throw new NotFound("No such client");
    const value = token();
    await run(db, `INSERT INTO sessions (token, user_id, view_only, created_at) VALUES (?, ?, 1, ?)`, value, clientId, new Date().toISOString());
    return value;
}
function foodFromRow(row: FoodValues): FoodValues {
    return {
        id: row.id,
        name: row.name,
        category: row.category,
        protein_g: row.protein_g,
        carbs_g: row.carbs_g,
        fat_g: row.fat_g,
        fibre_g: row.fibre_g,
        basis_qty: row.basis_qty,
        basis_unit: row.basis_unit,
        basis_label: row.basis_label,
        state: row.state,
        label_kcal: row.label_kcal,
    };
}
async function libraryNames(db: DB) {
    return new Set((await all<{
        name: string;
    }>(db, `SELECT name FROM foods`)).map((row) => row.name));
}
function presentFood(row: FoodRow) {
    const food = foodFromRow(row);
    const drift = labelKcalDrift(food);
    return {
        ...food,
        barcode: row.barcode,
        checkStatus: row.check_status,
        notes: row.notes,
        canonicalKcal: canonicalKcal(food),
        labelDrift: drift,
    };
}
export async function listFoods(db: DB, query = "") {
    const like = `%${query.trim().toLowerCase()}%`;
    const rows = await all<FoodRow>(db, query.trim()
        ? `SELECT * FROM foods WHERE LOWER(name) LIKE ? OR LOWER(category) LIKE ? ORDER BY name`
        : `SELECT * FROM foods ORDER BY name`, ...(query.trim() ? [like, like] : []));
    return rows.map(presentFood);
}
export async function foodByBarcode(db: DB, code: string) {
    const row = await get<FoodRow>(db, `SELECT * FROM foods WHERE barcode = ?`, code.trim());
    return row ? presentFood(row) : null;
}
async function clientEngagement(db: DB, clientId: string, programmeId: string | null, startedOn: string, day: string) {
    const from = addDays(day, -27);
    const checkins = await all<{
        status: string;
        due_on: string;
        submitted_at: string | null;
    }>(db, `SELECT status, due_on, submitted_at FROM checkins WHERE client_id = ? AND due_on >= ? AND due_on <= ?`, clientId, from, day);
    const weekdays = programmeId
        ? (await all<{
            weekday: number;
        }>(db, `SELECT weekday FROM workouts WHERE programme_id = ?`, programmeId)).map((row) => row.weekday)
        : [];
    let planned = 0;
    for (let ago = 0; ago < 28; ago += 1) {
        const date = addDays(day, -ago);
        if (date < startedOn)
            continue;
        if (weekdays.includes(weekdayMon0(date)))
            planned += 1;
    }
    const logged = (await get<{
        n: number;
    }>(db, `SELECT COUNT(*) AS n FROM workout_logs WHERE client_id = ? AND log_date >= ? AND log_date <= ?`, clientId, from, day))?.n ?? 0;
    const daysFood = (await get<{
        n: number;
    }>(db, `SELECT COUNT(DISTINCT log_date) AS n FROM food_logs WHERE client_id = ? AND log_date >= ? AND log_date <= ?`, clientId, from, day))?.n ?? 0;
    const daysSteps = (await get<{
        n: number;
    }>(db, `SELECT COUNT(*) AS n FROM daily_logs WHERE client_id = ? AND log_date >= ? AND log_date <= ? AND steps IS NOT NULL`, clientId, from, day))?.n ?? 0;
    const daysWeight = (await get<{
        n: number;
    }>(db, `SELECT COUNT(*) AS n FROM daily_logs WHERE client_id = ? AND log_date >= ? AND log_date <= ? AND weight_kg IS NOT NULL`, clientId, from, day))?.n ?? 0;
    const messages = (await get<{
        n: number;
    }>(db, `SELECT COUNT(*) AS n FROM messages m JOIN threads t ON t.id = m.thread_id WHERE t.client_id = ? AND m.sender_role = 'client' AND substr(m.sent_at, 1, 10) >= ?`, clientId, from))?.n ?? 0;
    const opens = (await get<{
        n: number;
    }>(db, `SELECT COUNT(DISTINCT opened_on) AS n FROM app_opens WHERE client_id = ? AND opened_on >= ? AND opened_on <= ?`, clientId, from, day))?.n ?? 0;
    const onTime = checkins.filter((row) => row.submitted_at && row.submitted_at.slice(0, 10) <= addDays(row.due_on, 1)).length;
    return engagementScore({
        checkinsDue: checkins.length,
        checkinsOnTime: onTime,
        workoutsPlanned: planned,
        workoutsLogged: logged,
        days: 28,
        daysFoodLogged: daysFood,
        daysStepsLogged: daysSteps,
        daysWeightLogged: daysWeight,
        clientMessages: messages,
        appOpens: opens,
    });
}
async function missedStreak(db: DB, clientId: string, day: string) {
    const rows = await all<{
        status: string;
    }>(db, `SELECT status FROM checkins WHERE client_id = ? AND due_on <= ? ORDER BY due_on DESC`, clientId, day);
    let streak = 0;
    for (const row of rows) {
        if (row.status === "overdue")
            streak += 1;
        else
            break;
    }
    return streak;
}
async function latestDate(db: DB, sql: string, clientId: string) {
    const row = await get<{
        d: string | null;
    }>(db, sql, clientId);
    return row?.d ?? null;
}
async function silentDays(db: DB, clientId: string, day: string) {
    const dates = [
        await latestDate(db, `SELECT MAX(opened_on) AS d FROM app_opens WHERE client_id = ?`, clientId),
        await latestDate(db, `SELECT MAX(log_date) AS d FROM daily_logs WHERE client_id = ?`, clientId),
        await latestDate(db, `SELECT MAX(substr(submitted_at, 1, 10)) AS d FROM checkins WHERE client_id = ?`, clientId),
        await latestDate(db, `SELECT MAX(substr(m.sent_at, 1, 10)) AS d FROM messages m JOIN threads t ON t.id = m.thread_id WHERE t.client_id = ? AND m.sender_role = 'client'`, clientId),
    ].filter((value): value is string => Boolean(value));
    if (!dates.length)
        return 99;
    const latest = dates.sort().at(-1) as string;
    return Math.max(0, daysBetween(latest, day));
}
async function daysSince(db: DB, clientId: string, day: string, column: "weight_kg" | "food") {
    const sql = column === "food"
        ? `SELECT MAX(log_date) AS d FROM food_logs WHERE client_id = ?`
        : `SELECT MAX(log_date) AS d FROM daily_logs WHERE client_id = ? AND weight_kg IS NOT NULL`;
    const last = await latestDate(db, sql, clientId);
    if (!last)
        return null;
    return Math.max(0, daysBetween(last, day));
}
type ClientRow = {
    id: string;
    name: string;
    email: string;
    status: string;
    goal: string | null;
    sex: string | null;
    date_of_birth: string | null;
    started_on: string;
    checkin_weekday: number;
    tags: string;
    payment_label: string | null;
    price_gbp: number | null;
    price_schedule: string | null;
    subscription_active: number;
    notes: string | null;
    target_steps: number;
    target_sleep: number;
    water_target_ml: number;
    count_fluids: number;
    bottle_ml: number | null;
    adaptive_paused: number;
    posing: number;
    nutrition_plan_id: string | null;
    programme_id: string | null;
    supplement_plan_id: string | null;
    consent_at: string | null;
    consent_version: string | null;
};
async function clientRow(db: DB, clientId: string) {
    const row = await get<ClientRow>(db, `SELECT c.*, u.name, u.email, u.consent_at, u.consent_version
    FROM clients c JOIN users u ON u.id = c.id WHERE c.id = ? AND u.deleted_at IS NULL`, clientId);
    if (!row)
        throw new NotFound("No such client");
    return row;
}
export async function listClients(db: DB, actor: Session) {
    assertCoach(actor);
    const day = await today(db);
    const settings = await accountSettings(db);
    const rows = await all<ClientRow>(db, `SELECT c.*, u.name, u.email, u.consent_at, u.consent_version
    FROM clients c JOIN users u ON u.id = c.id WHERE u.deleted_at IS NULL ORDER BY c.status, u.name`);
    return (await Promise.all(rows.map(async (row) => await summariseClient(db, row, day, settings.missed_after, settings.silent_after))));
}
/** Names for the desk search. Does not load weight history or engagement for every athlete. */
export async function listClientLinks(db: DB, actor: Session) {
    assertCoach(actor);
    return await all<{ id: string; name: string }>(db, `SELECT c.id, u.name FROM clients c JOIN users u ON u.id = c.id WHERE u.deleted_at IS NULL ORDER BY u.name`);
}
/** One athlete for the client header. The protocol page uses this instead of the full roster. */
export async function clientHeader(db: DB, actor: Session, clientId: string) {
    assertCoach(actor);
    const day = await today(db);
    const settings = await accountSettings(db);
    return await summariseClient(db, await clientRow(db, clientId), day, settings.missed_after, settings.silent_after);
}
async function summariseClient(db: DB, row: ClientRow, day: string, missedAfter: number, silentAfter: number) {
    const engagement = await clientEngagement(db, row.id, row.programme_id, row.started_on, day);
    const missed = await missedStreak(db, row.id, day);
    const silent = await silentDays(db, row.id, day);
    const sinceWeight = await daysSince(db, row.id, day, "weight_kg");
    const sinceFood = await daysSince(db, row.id, day, "food");
    const flags = riskFlags({ missedStreak: missed, silentDays: silent, engagementBand: engagement.band, daysSinceWeight: sinceWeight, missedAfter, silentAfter });
    if (sinceFood != null && sinceFood >= 7)
        flags.push({ id: "logging", label: `No food logged for ${sinceFood} days` });
    const points = await all<{
        date: string;
        value: number;
    }>(db, `SELECT log_date AS date, weight_kg AS value FROM daily_logs WHERE client_id = ? AND weight_kg IS NOT NULL ORDER BY log_date`, row.id);
    const weight = windowStats(points, day, 7);
    const checkin = await get<{
        id: string;
        status: string;
        due_on: string;
        submitted_at: string | null;
    }>(db, `SELECT id, status, due_on, submitted_at FROM checkins WHERE client_id = ? AND due_on <= ? ORDER BY due_on DESC LIMIT 1`, row.id, day);
    const phase = await get<{
        name: string;
    }>(db, `SELECT name FROM phases WHERE client_id = ? AND active = 1`, row.id);
    return {
        id: row.id,
        name: row.name,
        email: row.email,
        status: row.status,
        goal: row.goal,
        tags: row.tags ? row.tags.split(",").map((tag) => tag.trim()).filter(Boolean) : [],
        payment: row.price_gbp == null ? "No fee" : `£${row.price_gbp} ${row.price_schedule}`,
        subscriptionActive: row.subscription_active === 1,
        engagement,
        risk: flags,
        weight: {
            latest: weight.latest == null ? null : round1(weight.latest),
            avg7: weight.avg == null ? null : round1(weight.avg),
            delta: weight.delta == null ? null : round1(weight.delta),
        },
        spark: weeklyAverages(points, day, 8).map((value) => round1(value)),
        checkin: checkin ? { id: checkin.id, status: checkin.status, dueOn: checkin.due_on, dueLabel: formatPretty(checkin.due_on) } : null,
        phase: phase?.name ?? "",
        posing: row.posing === 1,
    };
}
export async function clientOverview(db: DB, actor: Session, clientId: string) {
    assertCoach(actor);
    const day = await today(db);
    const settings = await accountSettings(db);
    const row = await clientRow(db, clientId);
    const summary = await summariseClient(db, row, day, settings.missed_after, settings.silent_after);
    const waists = await all<{
        waist: number;
        taken_on: string;
    }>(db, `SELECT waist, taken_on FROM measurements WHERE client_id = ? AND waist IS NOT NULL ORDER BY taken_on DESC LIMIT 2`, clientId);
    const monday = mondayOf(day);
    const planned = (await all<{
        weekday: number;
    }>(db, `SELECT weekday FROM workouts WHERE programme_id = ?`, row.programme_id)).map((item) => item.weekday);
    let sessionsPlanned = 0;
    for (let i = 0; i < 7; i += 1)
        if (planned.includes(i) && addDays(monday, i) <= day)
            sessionsPlanned += 1;
    const sessionsDone = (await get<{
        n: number;
    }>(db, `SELECT COUNT(*) AS n FROM workout_logs WHERE client_id = ? AND log_date >= ? AND log_date <= ?`, clientId, monday, day))?.n ?? 0;
    const nutrition = await weekNutrition(db, clientId, row.nutrition_plan_id, day);
    const steps = windowStats(await all<{
        date: string;
        value: number;
    }>(db, `SELECT log_date AS date, steps AS value FROM daily_logs WHERE client_id = ? AND steps IS NOT NULL ORDER BY log_date`, clientId), day, 7);
    const lastMessage = await get<{
        body: string;
        sender_role: string;
        sent_at: string;
    }>(db, `SELECT m.body, m.sender_role, m.sent_at FROM messages m JOIN threads t ON t.id = m.thread_id WHERE t.client_id = ? ORDER BY m.sent_at DESC LIMIT 1`, clientId);
    const photoCheckin = await get<{
        id: string;
        due_on: string;
    }>(db, `SELECT c.id, c.due_on FROM checkins c WHERE c.client_id = ? AND c.status IN ('submitted', 'reviewed') ORDER BY c.due_on DESC LIMIT 1`, clientId);
    const photos = photoCheckin
        ? await all<{
            pose: string;
            svg: string | null;
            image_data: string | null;
            media_id: string | null;
        }>(db, `SELECT pose, svg, image_data, media_id FROM checkin_photos WHERE checkin_id = ? ORDER BY pose`, photoCheckin.id) : [];
    const protocolCount = (await get<{
        n: number;
    }>(db, `SELECT COUNT(*) AS n FROM protocols WHERE client_id = ?`, clientId))?.n ?? 0;
    return {
        ...summary,
        profile: row,
        waist: waists[0] ? { value: waists[0].waist, date: waists[0].taken_on, delta: waists[1] ? round1(waists[0].waist - waists[1].waist) : null } : null,
        sessions: { done: sessionsDone, planned: sessionsPlanned },
        nutrition,
        steps: { avg: steps.avg == null ? null : Math.round(steps.avg), target: row.target_steps },
        lastMessage,
        photos: photos.map((photo) => ({ ...photo, dueOn: photoCheckin?.due_on })),
        protocolOnFile: protocolCount > 0,
        engagementParts: summary.engagement.parts,
    };
}
async function planDayLines(db: DB, planId: string | null, dayName: string) {
    if (!planId)
        return [];
    const day = await get<{
        id: string;
    }>(db, `SELECT id FROM plan_days WHERE plan_id = ? AND name = ?`, planId, dayName);
    if (!day)
        return [];
    return await all<{
        amount: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        fibre_g: number | null;
        basis_qty: number;
        name: string;
        id: string;
        category: string;
        basis_unit: FoodValues["basis_unit"];
        basis_label: string;
        state: FoodValues["state"];
        label_kcal: number | null;
    }>(db, `SELECT mf.amount, f.id, f.name, f.category, f.protein_g, f.carbs_g, f.fat_g, f.fibre_g, f.basis_qty, f.basis_unit, f.basis_label, f.state, f.label_kcal
     FROM meals m JOIN meal_foods mf ON mf.meal_id = m.id JOIN foods f ON f.id = mf.food_id
     WHERE m.day_id = ?`, day.id);
}
async function weekNutrition(db: DB, clientId: string, planId: string | null, day: string) {
    const from = addDays(day, -6);
    const dates = await all<{
        log_date: string;
    }>(db, `SELECT DISTINCT log_date FROM food_logs WHERE client_id = ? AND log_date >= ? AND log_date <= ? ORDER BY log_date`, clientId, from, day);
    if (!dates.length || !planId)
        return { days: 0, avgKcal: null as number | null, targetKcal: null as number | null, compliance: null as number | null };
    let kcal = 0;
    let target = 0;
    for (const entry of dates) {
        const logged = await foodLogTotals(db, clientId, entry.log_date);
        const trained = await get(db, `SELECT id FROM workout_logs WHERE client_id = ? AND log_date = ?`, clientId, entry.log_date);
        const lines = await planDayLines(db, planId, trained ? "Training day" : "Rest day");
        const planKcal = presentTotals(sumLines(lines.map((line) => ({ food: foodFromRow(line), amount: line.amount })))).kcal;
        kcal += logged.kcal;
        target += planKcal;
    }
    const avgKcal = Math.round(kcal / dates.length);
    const targetKcal = Math.round(target / dates.length);
    return { days: dates.length, avgKcal, targetKcal, compliance: targetKcal ? Math.round((avgKcal / targetKcal) * 100) : null };
}
async function foodLogTotals(db: DB, clientId: string, date: string) {
    const lines = await all<{
        amount: number;
    } & FoodRow>(db, `SELECT fl.amount, f.* FROM food_logs fl JOIN foods f ON f.id = fl.food_id WHERE fl.client_id = ? AND fl.log_date = ?`, clientId, date);
    return presentTotals(sumLines(lines.map((line) => ({ food: foodFromRow(line), amount: line.amount }))));
}
export async function inbox(db: DB, actor: Session) {
    assertCoach(actor);
    const day = await today(db);
    const monday = mondayOf(day);
    const clients = (await listClients(db, actor)).filter((client) => client.status === "active" && client.checkin);
    const waiting = clients.filter((client) => client.checkin?.status === "submitted");
    const dueToday = clients.filter((client) => client.checkin?.status === "due" && client.checkin.dueOn === day);
    const overdue = clients.filter((client) => client.checkin?.status === "overdue");
    const reviewed = await all<{
        n: number;
    }>(db, `SELECT COUNT(*) AS n FROM checkins c JOIN clients cl ON cl.id = c.client_id WHERE c.status = 'reviewed' AND substr(c.reviewed_at, 1, 10) >= ?`, monday);
    const submittedWeek = await all<{
        n: number;
    }>(db, `SELECT COUNT(*) AS n FROM checkins WHERE status IN ('submitted', 'reviewed') AND due_on >= ? AND due_on <= ?`, monday, day);
    const oldest = waiting.map((client) => client.checkin!.dueOn).sort()[0] ?? null;
    return {
        today: day,
        waiting: waiting.length,
        oldest: oldest ? formatPretty(oldest) : "None",
        dueToday: dueToday.length,
        overdue: overdue.length,
        reviewedThisWeek: reviewed[0]?.n ?? 0,
        submittedThisWeek: submittedWeek[0]?.n ?? 0,
        rows: clients,
    };
}
export async function checkinInsights(db: DB, actor: Session) {
    assertCoach(actor);
    const day = await today(db);
    const from = addDays(day, -41);
    const rows = await all<{
        status: string;
        due_on: string;
        submitted_at: string | null;
        reviewed_at: string | null;
    }>(db, `SELECT status, due_on, submitted_at, reviewed_at FROM checkins WHERE due_on >= ? AND due_on <= ?`, from, day);
    const due = rows.length || 1;
    const submitted = rows.filter((row) => row.status === "submitted" || row.status === "reviewed");
    const onTime = submitted.filter((row) => row.submitted_at && row.submitted_at.slice(0, 10) <= addDays(row.due_on, 1)).length;
    const missed = rows.filter((row) => row.status === "overdue").length;
    const hours = submitted
        .filter((row) => row.reviewed_at && row.submitted_at)
        .map((row) => (Date.parse(row.reviewed_at as string) - Date.parse(row.submitted_at as string)) / 36e5);
    const feedbackHours = hours.length ? Math.round(hours.reduce((sum, value) => sum + value, 0) / hours.length) : null;
    const rate = (numerator: number) => Math.round((numerator / due) * 100);
    const band = (value: number, good: number, watch: number, lowerBetter = false) => {
        if (lowerBetter)
            return value <= good ? "good" : value <= watch ? "watch" : "behind";
        return value >= good ? "good" : value >= watch ? "watch" : "behind";
    };
    return {
        from, today: day,
        onTime: { value: rate(onTime), band: band(rate(onTime), 80, 60) },
        completion: { value: rate(submitted.length), band: band(rate(submitted.length), 85, 70) },
        missed: { value: rate(missed), band: band(rate(missed), 5, 15, true) },
        feedbackHours,
        due: rows.length,
    };
}
export async function checkinDetail(db: DB, actor: Session, checkinId: string) {
    const row = await get<{
        id: string;
        client_id: string;
        due_on: string;
        status: string;
        submitted_at: string | null;
        reviewed_at: string | null;
        feedback: string | null;
        draft_praise: string | null;
        draft_points: string | null;
        draft_close: string | null;
        draft_loom: string | null;
        loom_url: string | null;
        weight_kg: number | null;
        steps: number | null;
        sleep_hours: number | null;
        energy: number | null;
        soreness: number | null;
        name: string;
    }>(db, `SELECT c.*, u.name FROM checkins c JOIN users u ON u.id = c.client_id WHERE c.id = ?`, checkinId);
    if (!row)
        throw new NotFound("No such check-in");
    assertCanReadClient(actor, row.client_id);
    const questions = await all<{
        question_key: string;
        label: string;
        section: string;
        type: string;
        sort: number;
    }>(db, `SELECT question_key, label, section, type, sort FROM checkin_questions WHERE template_id = 'tpl_checkin' ORDER BY sort`);
    const answers = await all<{
        question_key: string;
        number_value: number | null;
        text_value: string | null;
    }>(db, `SELECT question_key, number_value, text_value FROM checkin_answers WHERE checkin_id = ?`, checkinId);
    const byKey = new Map(answers.map((answer) => [answer.question_key, answer]));
    const photos = await all<{
        pose: string;
        svg: string | null;
        image_data: string | null;
        media_id: string | null;
    }>(db, `SELECT pose, svg, image_data, media_id FROM checkin_photos WHERE checkin_id = ?`, checkinId);
    const previous = await get<{
        id: string;
        due_on: string;
        weight_kg: number | null;
    }>(db, `SELECT id, due_on, weight_kg FROM checkins WHERE client_id = ? AND due_on < ? AND status IN ('submitted', 'reviewed') ORDER BY due_on DESC LIMIT 1`, row.client_id, row.due_on);
    const previousPhotos = previous
        ? await all<{
            pose: string;
            svg: string | null;
            image_data: string | null;
            media_id: string | null;
        }>(db, `SELECT pose, svg, image_data, media_id FROM checkin_photos WHERE checkin_id = ?`, previous.id) : [];
    const previousAnswers = previous
        ? await all<{
            question_key: string;
            number_value: number | null;
            text_value: string | null;
        }>(db, `SELECT question_key, number_value, text_value FROM checkin_answers WHERE checkin_id = ?`, previous.id) : [];
    const logged = await get<{
        weight_kg: number | null;
    }>(db, `SELECT weight_kg FROM daily_logs WHERE client_id = ? AND log_date = ?`, row.client_id, row.due_on);
    const loggedWeight = logged?.weight_kg ?? null;
    return {
        id: row.id,
        clientId: row.client_id,
        clientName: row.name,
        dueOn: row.due_on,
        dueLabel: formatPretty(row.due_on),
        status: row.status,
        submittedAt: row.submitted_at,
        reviewedAt: row.reviewed_at,
        feedback: row.feedback,
        draftPraise: row.draft_praise ?? "",
        draftPoints: row.draft_points ?? "",
        draftClose: row.draft_close ?? "",
        draftLoom: row.draft_loom ?? "",
        loomUrl: row.loom_url,
        weightKg: row.weight_kg,
        loggedWeight,
        disagreement: row.weight_kg != null && loggedWeight != null && Math.abs(row.weight_kg - loggedWeight) >= 0.3,
        steps: row.steps,
        sleepHours: row.sleep_hours,
        energy: row.energy,
        soreness: row.soreness,
        sections: groupSections(questions.map((question) => {
            const answer = byKey.get(question.question_key);
            return { ...question, number: answer?.number_value ?? null, text: answer?.text_value ?? null };
        })),
        photos,
        previous: previous ? {
            id: previous.id,
            dueOn: previous.due_on,
            dueLabel: formatPretty(previous.due_on),
            weightKg: previous.weight_kg,
            photos: previousPhotos,
            answers: previousAnswers,
        } : null,
    };
}
function groupSections<T extends {
    section: string;
}>(questions: T[]): {
    section: string;
    questions: T[];
}[] {
    const sections: {
        section: string;
        questions: T[];
    }[] = [];
    for (const question of questions) {
        const last = sections.at(-1);
        if (!last || last.section !== question.section)
            sections.push({ section: question.section, questions: [question] });
        else
            last.questions.push(question);
    }
    return sections;
}
export async function saveFeedback(db: DB, actor: Session, checkinId: string, feedback: string) {
    assertCoach(actor);
    assertCanMutate(actor);
    const text = feedback.trim();
    if (!text)
        throw new ValidationError("Write the feedback first.");
    const row = await get<{
        client_id: string;
        status: string;
    }>(db, `SELECT client_id, status FROM checkins WHERE id = ?`, checkinId);
    if (!row)
        throw new NotFound("No such check-in");
    if (row.status !== "submitted" && row.status !== "reviewed")
        throw new ValidationError("This check-in has not been submitted.");
    const now = `${await today(db)}T12:00:00`;
    await run(db, `UPDATE checkins SET feedback = ?, status = 'reviewed', reviewed_at = ? WHERE id = ?`, text, now, checkinId);
    await run(db, `INSERT INTO notifications (id, user_id, title, body, href, created_at) VALUES (?, ?, 'Feedback is in', ?, '/check-in', ?)`, nid("note"), row.client_id, text.slice(0, 140), now);
}
function feedbackFields(input: { praise: string; points: string; close: string; loom: string }) {
    return {
        praise: input.praise,
        points: input.points.split(/\n+/),
        close: input.close,
        loom: input.loom,
    };
}
export async function saveFeedbackDraft(db: DB, actor: Session, checkinId: string, input: { praise: string; points: string; close: string; loom: string }) {
    assertCoach(actor);
    assertCanMutate(actor);
    const row = await get<{ status: string }>(db, `SELECT status FROM checkins WHERE id = ?`, checkinId);
    if (!row) throw new NotFound("No such check-in");
    if (row.status !== "submitted" && row.status !== "reviewed") throw new ValidationError("This check-in has not been submitted.");
    await run(db, `UPDATE checkins SET draft_praise = ?, draft_points = ?, draft_close = ?, draft_loom = ? WHERE id = ?`, input.praise, input.points, input.close, input.loom, checkinId);
}
export async function sendStructuredFeedback(db: DB, actor: Session, checkinId: string, input: { praise: string; points: string; close: string; loom: string }) {
    let text = "";
    try {
        text = composeFeedback(feedbackFields(input));
    } catch (error) {
        throw new ValidationError(error instanceof Error ? error.message : "Write the feedback first.");
    }
    await saveFeedback(db, actor, checkinId, text);
    await run(db, `UPDATE checkins SET draft_praise = ?, draft_points = ?, draft_close = ?, draft_loom = ?, loom_url = ? WHERE id = ?`, input.praise, input.points, input.close, input.loom, input.loom.trim() || null, checkinId);
}
export async function listCheckins(db: DB, actor: Session, clientId: string) {
    assertCanReadClient(actor, clientId);
    const client = await clientRow(db, clientId);
    const rows = await all<{
        id: string;
        due_on: string;
        status: string;
        submitted_at: string | null;
        weight_kg: number | null;
        feedback: string | null;
    }>(db, `SELECT id, due_on, status, submitted_at, weight_kg, feedback FROM checkins WHERE client_id = ? ORDER BY due_on DESC`, clientId);
    const reviewed = rows.filter((row) => row.submitted_at);
    const onTime = reviewed.filter((row) => row.submitted_at && row.submitted_at.slice(0, 10) <= addDays(row.due_on, 1)).length;
    return {
        clientName: client.name,
        onTime: reviewed.length ? Math.round((onTime / reviewed.length) * 100) : null,
        rows: rows.map((row) => ({ ...row, dueLabel: formatPretty(row.due_on) })),
    };
}
export async function metricSeries(db: DB, actor: Session, clientId: string, metric: "weight" | "steps" | "cardio" | "sleep" | "soreness" | "energy") {
    assertCanReadClient(actor, clientId);
    const column = { weight: "weight_kg", steps: "steps", cardio: "cardio_min", sleep: "sleep_hours", soreness: "soreness", energy: "energy" }[metric];
    const points = await all<{
        date: string;
        value: number | null;
    }>(db, `SELECT log_date AS date, ${column} AS value FROM daily_logs WHERE client_id = ? ORDER BY log_date`, clientId);
    const day = await today(db);
    const stats = windowStats(points, day, 7);
    return {
        metric,
        points,
        stats: {
            latest: stats.latest == null ? null : metric === "steps" || metric === "cardio" ? Math.round(stats.latest) : round1(stats.latest),
            avg: stats.avg == null ? null : metric === "steps" || metric === "cardio" ? Math.round(stats.avg) : round1(stats.avg),
            high: stats.high == null ? null : metric === "steps" || metric === "cardio" ? Math.round(stats.high) : round1(stats.high),
            low: stats.low == null ? null : metric === "steps" || metric === "cardio" ? Math.round(stats.low) : round1(stats.low),
            delta: stats.delta == null ? null : metric === "steps" || metric === "cardio" ? Math.round(stats.delta) : round1(stats.delta),
        },
    };
}
export async function measurementSeries(db: DB, actor: Session, clientId: string) {
    assertCanReadClient(actor, clientId);
    return await all<Record<string, string | number | null>>(db, `SELECT * FROM measurements WHERE client_id = ? ORDER BY taken_on`, clientId);
}
export async function gallery(db: DB, actor: Session, clientId: string) {
    assertCanReadClient(actor, clientId);
    const checkins = await all<{
        id: string;
        due_on: string;
        weight_kg: number | null;
    }>(db, `SELECT id, due_on, weight_kg FROM checkins WHERE client_id = ? AND status IN ('submitted', 'reviewed') ORDER BY due_on DESC`, clientId);
    return (await Promise.all(checkins.map(async (checkin) => ({
        ...checkin,
        dueLabel: formatPretty(checkin.due_on),
        photos: await all<{
            pose: string;
            svg: string | null;
            image_data: string | null;
            media_id: string | null;
        }>(db, `SELECT pose, svg, image_data, media_id FROM checkin_photos WHERE checkin_id = ?`, checkin.id),
    })))).filter((checkin) => checkin.photos.length > 0);
}
export async function clientCalendar(db: DB, actor: Session, clientId: string) {
    assertCanReadClient(actor, clientId);
    const row = await clientRow(db, clientId);
    const day = await today(db);
    const monday = mondayOf(day);
    const plan = row.nutrition_plan_id ? await getPlan(db, actor, row.nutrition_plan_id) : null;
    const programme = row.programme_id ? await getProgramme(db, actor, row.programme_id) : null;
    return (await Promise.all(Array.from({ length: 7 }, async (_, index) => {
        const date = addDays(monday, index);
        const workout = programme?.workouts.find((item) => item.weekday === index) ?? null;
        const logged = Boolean(await get(db, `SELECT id FROM workout_logs WHERE client_id = ? AND log_date = ?`, clientId, date));
        const dayPlan = plan?.days.find((item) => item.name === (workout ? "Training day" : "Rest day")) ?? plan?.days[0] ?? null;
        const log = await get<{
            steps: number | null;
            cardio_min: number | null;
        }>(db, `SELECT steps, cardio_min FROM daily_logs WHERE client_id = ? AND log_date = ?`, clientId, date);
        const checkin = await get<{
            status: string;
        }>(db, `SELECT status FROM checkins WHERE client_id = ? AND due_on = ?`, clientId, date);
        return {
            date,
            label: formatPretty(date),
            isToday: date === day,
            workout: workout ? { name: workout.name, logged } : null,
            kcal: dayPlan?.computed.kcal ?? null,
            protein: dayPlan?.computed.protein ?? null,
            carbs: dayPlan?.computed.carbs ?? null,
            fat: dayPlan?.computed.fat ?? null,
            steps: log?.steps ?? null,
            cardio: log?.cardio_min ?? null,
            checkin: checkin?.status ?? null,
        };
    })));
}
export async function coachCalendar(db: DB, actor: Session) {
    assertCoach(actor);
    const day = await today(db);
    const clients = (await listClients(db, actor)).filter((client) => client.status === "active");
    return {
        today: day,
        label: formatPretty(day),
        week: (await Promise.all(clients.map(async (client) => ({
            id: client.id,
            name: client.name,
            days: await clientCalendar(db, actor, client.id),
        })))),
    };
}
export async function phaseList(db: DB, actor: Session, clientId: string) {
    assertCanReadClient(actor, clientId);
    return await all<{
        id: string;
        name: string;
        sort: number;
        start_date: string | null;
        end_date: string | null;
        active: number;
        weeks: number | null;
        notes: string | null;
    }>(db, `SELECT * FROM phases WHERE client_id = ? ORDER BY sort`, clientId);
}
export async function setActivePhase(db: DB, actor: Session, clientId: string, phaseId: string) {
    assertCoach(actor);
    assertCanMutate(actor);
    const phase = await get<{
        id: string;
    }>(db, `SELECT id FROM phases WHERE id = ? AND client_id = ?`, phaseId, clientId);
    if (!phase)
        throw new NotFound("No such phase");
    await run(db, `UPDATE phases SET active = 0 WHERE client_id = ?`, clientId);
    await run(db, `UPDATE phases SET active = 1 WHERE id = ?`, phaseId);
}
async function loadPlanStructure(db: DB, planId: string) {
    const plan = await get<{
        id: string;
        name: string;
        client_id: string | null;
        is_template: number;
        status: string;
        notes: string | null;
        tags: string;
    }>(db, `SELECT * FROM nutrition_plans WHERE id = ?`, planId);
    if (!plan)
        throw new NotFound("No such plan");
    const names = await libraryNames(db);
    const days = (await Promise.all((await all<{
        id: string;
        name: string;
        sort: number;
        claimed_kcal: number | null;
        claimed_protein: number | null;
        claimed_carbs: number | null;
        claimed_fat: number | null;
        claimed_fibre: number | null;
    }>(db, `SELECT * FROM plan_days WHERE plan_id = ? ORDER BY sort`, planId)).map(async (day) => {
        const meals = (await Promise.all((await all<{
            id: string;
            name: string;
            sort: number;
        }>(db, `SELECT * FROM meals WHERE day_id = ? ORDER BY sort`, day.id)).map(async (meal) => {
            const foods = (await all<FoodRow & {
                amount: number;
                line_id: string;
            }>(db, `SELECT mf.id AS line_id, mf.amount, f.* FROM meal_foods mf JOIN foods f ON f.id = mf.food_id WHERE mf.meal_id = ? ORDER BY mf.sort`, meal.id)).map((line) => {
                const food = foodFromRow(line);
                const totals = presentTotals(scaleFood(food, line.amount));
                return {
                    id: line.line_id,
                    foodId: food.id,
                    name: food.name,
                    amount: line.amount,
                    amountLabel: formatAmount(food, line.amount),
                    state: food.state,
                    ...totals,
                };
            });
            const raw = foods.reduce((sum, line) => addTotals(sum, { kcal: line.kcal, protein: line.protein, carbs: line.carbs, fat: line.fat, fibre: line.fibre }), emptyTotals());
            return { id: meal.id, name: meal.name, foods, totals: presentTotals(raw) };
        })));
        return { day, meals };
    })));
    const input: DayInput[] = await Promise.all(days.map(async ({ day, meals }) => ({
        name: day.name,
        claimed: day.claimed_kcal == null ? null : {
            kcal: day.claimed_kcal,
            protein: day.claimed_protein ?? 0,
            carbs: day.claimed_carbs ?? 0,
            fat: day.claimed_fat ?? 0,
            fibre: day.claimed_fibre ?? 0,
        },
        meals: await Promise.all(meals.map(async (meal) => ({
            name: meal.name,
            lines: (await all<FoodRow & {
                amount: number;
            }>(db, `SELECT mf.amount, f.* FROM meal_foods mf JOIN foods f ON f.id = mf.food_id WHERE mf.meal_id = ?`, meal.id)).map((line) => ({ food: foodFromRow(line), amount: line.amount })),
        }))),
    })));
    const check: PlanCheck = checkPlan(input, (food) => weighingWarning(food, names));
    return {
        id: plan.id,
        name: plan.name,
        clientId: plan.client_id,
        isTemplate: plan.is_template === 1,
        status: plan.status,
        notes: plan.notes,
        tags: plan.tags,
        check,
        days: days.map(({ day, meals }, index) => ({
            id: day.id,
            name: day.name,
            claimed: check.days[index].claimed,
            computed: check.days[index].computed,
            mismatches: check.days[index].mismatches,
            weighing: check.days[index].weighing,
            meals,
        })),
    };
}
export async function getPlan(db: DB, actor: Session, planId: string) {
    const plan = await loadPlanStructure(db, planId);
    if (plan.clientId)
        assertCanReadClient(actor, plan.clientId);
    else
        assertCoach(actor);
    return plan;
}
export async function listNutritionTemplates(db: DB, actor: Session) {
    assertCoach(actor);
    return (await Promise.all((await all<{
        id: string;
        name: string;
        status: string;
        tags: string;
        client_id: string | null;
    }>(db, `SELECT id, name, status, tags, client_id FROM nutrition_plans WHERE is_template = 1 ORDER BY status, name`)).map(async (plan) => ({ ...plan, check: (await getPlan(db, actor, plan.id)).check }))));
}
export async function addMealFood(db: DB, actor: Session, mealId: string, foodId: string, amount: number) {
    assertCoach(actor);
    assertCanMutate(actor);
    if (!(amount > 0))
        throw new ValidationError("Enter an amount above zero.");
    const meal = await get(db, `SELECT id FROM meals WHERE id = ?`, mealId);
    const food = await get(db, `SELECT id FROM foods WHERE id = ?`, foodId);
    if (!meal || !food)
        throw new NotFound("Meal or food was not found");
    const sort = (await get<{
        n: number;
    }>(db, `SELECT COALESCE(MAX(sort), -1) + 1 AS n FROM meal_foods WHERE meal_id = ?`, mealId))?.n ?? 0;
    await run(db, `INSERT INTO meal_foods (id, meal_id, food_id, amount, sort) VALUES (?, ?, ?, ?, ?)`, nid("line"), mealId, foodId, amount, sort);
}
export async function removeMealFood(db: DB, actor: Session, lineId: string) {
    assertCoach(actor);
    assertCanMutate(actor);
    await run(db, `DELETE FROM meal_foods WHERE id = ?`, lineId);
}
export async function acceptPlanTotals(db: DB, actor: Session, planId: string) {
    assertCoach(actor);
    assertCanMutate(actor);
    const plan = await getPlan(db, actor, planId);
    for (const day of plan.days) {
        await run(db, `UPDATE plan_days SET claimed_kcal = ?, claimed_protein = ?, claimed_carbs = ?, claimed_fat = ?, claimed_fibre = ? WHERE id = ?`, day.computed.kcal, day.computed.protein, day.computed.carbs, day.computed.fat, day.computed.fibre, day.id);
    }
}
export async function getProgramme(db: DB, actor: Session, programmeId: string) {
    const programme = await get<{
        id: string;
        name: string;
        client_id: string | null;
        is_template: number;
        focus: string | null;
        notes: string | null;
        tags: string;
    }>(db, `SELECT * FROM programmes WHERE id = ?`, programmeId);
    if (!programme)
        throw new NotFound("No such programme");
    if (programme.client_id)
        assertCanReadClient(actor, programme.client_id);
    else
        assertCoach(actor);
    const workouts = (await Promise.all((await all<{
        id: string;
        name: string;
        weekday: number | null;
        sort: number;
    }>(db, `SELECT * FROM workouts WHERE programme_id = ? ORDER BY sort`, programmeId)).map(async (workout) => {
        const exercises = (await Promise.all((await all<{
            id: string;
            exercise_id: string;
            note: string | null;
            name: string;
            muscle: string;
            equipment: string | null;
        }>(db, `SELECT we.id, we.exercise_id, we.note, e.name, e.muscle, e.equipment
       FROM workout_exercises we JOIN exercises e ON e.id = we.exercise_id WHERE we.workout_id = ? ORDER BY we.sort`, workout.id)).map(async (exercise) => ({
            ...exercise,
            sets: await all<{
                id: string;
                set_number: number;
                reps_min: number | null;
                reps_max: number | null;
                rest_seconds: number | null;
                tempo: string | null;
                set_type: string;
            }>(db, `SELECT * FROM exercise_sets WHERE workout_exercise_id = ? ORDER BY set_number`, exercise.id),
        }))));
        const setCount = exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0);
        const seconds = exercises.reduce((sum, exercise) => sum + exercise.sets.reduce((inner, set) => inner + (set.rest_seconds ?? 60) + 45, 0), 0);
        return { ...workout, exercises, setCount, minutes: Math.round(seconds / 60) };
    })));
    const muscles = new Map<string, number>();
    for (const workout of workouts) {
        for (const exercise of workout.exercises) {
            muscles.set(exercise.muscle, (muscles.get(exercise.muscle) ?? 0) + exercise.sets.length);
        }
    }
    return {
        id: programme.id,
        name: programme.name,
        clientId: programme.client_id,
        isTemplate: programme.is_template === 1,
        focus: programme.focus,
        notes: programme.notes,
        tags: programme.tags,
        workouts,
        muscles: [...muscles.entries()].map(([muscle, sets]) => ({ muscle, sets })).sort((a, b) => b.sets - a.sets),
    };
}
export async function listProgrammeTemplates(db: DB, actor: Session) {
    assertCoach(actor);
    return await all<{
        id: string;
        name: string;
        focus: string | null;
        tags: string;
    }>(db, `SELECT id, name, focus, tags FROM programmes WHERE is_template = 1 ORDER BY name`);
}
export async function addExerciseToWorkout(db: DB, actor: Session, workoutId: string, exerciseId: string) {
    assertCoach(actor);
    assertCanMutate(actor);
    const workout = await get(db, `SELECT id FROM workouts WHERE id = ?`, workoutId);
    const exercise = await get(db, `SELECT id FROM exercises WHERE id = ?`, exerciseId);
    if (!workout || !exercise)
        throw new NotFound("Workout or exercise was not found");
    const sort = (await get<{
        n: number;
    }>(db, `SELECT COALESCE(MAX(sort), -1) + 1 AS n FROM workout_exercises WHERE workout_id = ?`, workoutId))?.n ?? 0;
    const link = nid("wx");
    await run(db, `INSERT INTO workout_exercises (id, workout_id, exercise_id, sort, note) VALUES (?, ?, ?, ?, NULL)`, link, workoutId, exerciseId, sort);
    for (let set = 1; set <= 3; set += 1) {
        await run(db, `INSERT INTO exercise_sets (id, workout_exercise_id, set_number, reps_min, reps_max, rest_seconds, tempo, set_type) VALUES (?, ?, ?, 8, 12, 90, '2-0-1-0', 'Working')`, `${link}_s${set}`, link, set);
    }
}
export async function listExercises(db: DB, query = "") {
    const like = `%${query.trim().toLowerCase()}%`;
    return await all<{
        id: string;
        name: string;
        muscle: string;
        equipment: string | null;
        category: string;
    }>(db, query.trim() ? `SELECT * FROM exercises WHERE LOWER(name) LIKE ? OR LOWER(muscle) LIKE ? ORDER BY name` : `SELECT * FROM exercises ORDER BY name`, ...(query.trim() ? [like, like] : []));
}
export async function supplementPlan(db: DB, actor: Session, planId: string) {
    const plan = await get<{
        id: string;
        name: string;
        client_id: string | null;
        is_template: number;
        notes: string | null;
    }>(db, `SELECT * FROM supplement_plans WHERE id = ?`, planId);
    if (!plan)
        throw new NotFound("No such supplement plan");
    if (plan.client_id)
        assertCanReadClient(actor, plan.client_id);
    else
        assertCoach(actor);
    const items = await all<{
        id: string;
        amount: string;
        timing: string | null;
        name: string;
        brand: string | null;
        category: string;
        unit: string;
    }>(db, `SELECT si.id, si.amount, si.timing, s.name, s.brand, s.category, s.unit
     FROM supplement_items si JOIN supplements s ON s.id = si.supplement_id WHERE si.plan_id = ? ORDER BY si.sort`, planId);
    return { ...plan, isTemplate: plan.is_template === 1, items };
}
export async function listSupplementTemplates(db: DB, actor: Session) {
    assertCoach(actor);
    return await all<{
        id: string;
        name: string;
    }>(db, `SELECT id, name FROM supplement_plans WHERE is_template = 1 ORDER BY name`);
}
export async function listSupplementLibrary(db: DB) {
    return await all<{
        id: string;
        name: string;
        brand: string | null;
        category: string;
        unit: string;
    }>(db, `SELECT * FROM supplements ORDER BY category, name`);
}
export async function listProtocol(db: DB, actor: Session, clientId: string) {
    if (!canReadProtocol(actor))
        throw new Forbidden("Protocols are private to the coach");
    assertCanReadClient(actor, clientId);
    return await all<{
        id: string;
        compound: string;
        dose: string;
        frequency: string;
        start_date: string;
        end_date: string | null;
        notes: string | null;
        compound_id: string | null;
        unit: string | null;
        weekly_mg: number | null;
    }>(db, `SELECT id, compound, dose, frequency, start_date, end_date, notes, compound_id, unit, weekly_mg FROM protocols WHERE client_id = ? ORDER BY start_date`, clientId);
}
export async function saveProtocol(db: DB, actor: Session, input: {
    id?: string;
    clientId: string;
    compound: string;
    dose: string;
    frequency: string;
    startDate: string;
    endDate: string;
    notes: string;
    compoundId?: string;
    unit?: string;
}) {
    if (!canReadProtocol(actor))
        throw new Forbidden("Protocols are private to the coach");
    assertCanMutate(actor);
    if (!input.compound.trim() || !input.dose.trim() || !input.frequency.trim() || !input.startDate) {
        throw new ValidationError("Compound, dose, frequency and a start date are required.");
    }
    const weekly = weeklyMg(input.dose, input.frequency, input.unit || "mg");
    if (input.id) {
        await run(db, `UPDATE protocols SET compound = ?, dose = ?, frequency = ?, start_date = ?, end_date = ?, notes = ?, compound_id = ?, unit = ?, weekly_mg = ? WHERE id = ? AND client_id = ?`, input.compound.trim(), input.dose.trim(), input.frequency.trim(), input.startDate, input.endDate || null, input.notes.trim(), input.compoundId || null, input.unit || null, weekly, input.id, input.clientId);
    }
    else {
        await run(db, `INSERT INTO protocols (id, client_id, compound, dose, frequency, start_date, end_date, notes, compound_id, unit, weekly_mg) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, nid("prot"), input.clientId, input.compound.trim(), input.dose.trim(), input.frequency.trim(), input.startDate, input.endDate || null, input.notes.trim(), input.compoundId || null, input.unit || null, weekly);
    }
}
export async function deleteProtocol(db: DB, actor: Session, id: string) {
    if (!canReadProtocol(actor))
        throw new Forbidden("Protocols are private to the coach");
    assertCanMutate(actor);
    await run(db, `DELETE FROM protocols WHERE id = ?`, id);
}
export async function templateDetail(db: DB, actor: Session, templateId: string) {
    assertCoach(actor);
    const template = await get<{
        id: string;
        name: string;
        status: string;
        instructions: string | null;
    }>(db, `SELECT * FROM checkin_templates WHERE id = ?`, templateId);
    if (!template)
        throw new NotFound("No such template");
    const questions = await all<{
        id: string;
        section: string;
        sort: number;
        question_key: string;
        label: string;
        help: string | null;
        type: string;
        required: number;
        config: string | null;
    }>(db, `SELECT * FROM checkin_questions WHERE template_id = ? ORDER BY sort`, templateId);
    const assigned = templateId === "tpl_checkin"
        ? (await get<{
            n: number;
        }>(db, `SELECT COUNT(*) AS n FROM clients c JOIN users u ON u.id = c.id WHERE u.deleted_at IS NULL AND c.status = 'active'`))?.n ?? 0
        : 0;
    return { ...template, assigned, sections: groupSections(questions) };
}
export async function listCheckinTemplates(db: DB, actor: Session) {
    assertCoach(actor);
    return await all<{
        id: string;
        name: string;
        status: string;
    }>(db, `SELECT id, name, status FROM checkin_templates ORDER BY status DESC, name`);
}
export async function addQuestion(db: DB, actor: Session, templateId: string, input: {
    section: string;
    label: string;
    type: string;
}) {
    assertCoach(actor);
    assertCanMutate(actor);
    if (!input.label.trim())
        throw new ValidationError("Write the question.");
    const sort = (await get<{
        n: number;
    }>(db, `SELECT COALESCE(MAX(sort), -1) + 1 AS n FROM checkin_questions WHERE template_id = ?`, templateId))?.n ?? 0;
    const key = `custom_${nid("q")}`;
    await run(db, `INSERT INTO checkin_questions (id, template_id, section, sort, question_key, label, help, type, required, config) VALUES (?, ?, ?, ?, ?, ?, '', ?, 0, '{}')`, nid("q"), templateId, input.section.trim() || "Extra", sort, key, input.label.trim(), input.type || "text");
}
export async function deleteQuestion(db: DB, actor: Session, questionId: string) {
    assertCoach(actor);
    assertCanMutate(actor);
    await run(db, `DELETE FROM checkin_questions WHERE id = ?`, questionId);
}
export async function accountSettings(db: DB) {
    const row = await get<{
        business_name: string;
        coach_name: string;
        currency: string;
        weight_unit: string;
        measurement_unit: string;
        fluid_unit: string;
        week_starts: string;
        timezone: string;
        checkin_time: string;
        reminder: string;
        missed_after: number;
        silent_after: number;
        anchor_date: string;
        privacy_policy_url: string | null;
        remind_overdue_days: number;
    }>(db, `SELECT * FROM settings WHERE id = 'account'`);
    if (!row)
        throw new NotFound("Settings are missing");
    return row;
}
export async function saveSettings(db: DB, actor: Session, input: {
    businessName: string;
    checkinTime: string;
    reminder: string;
    missedAfter: number;
    silentAfter: number;
    privacyPolicyUrl: string;
    remindOverdueDays: number;
}) {
    assertCoach(actor);
    assertCanMutate(actor);
    await run(db, `UPDATE settings SET business_name = ?, checkin_time = ?, reminder = ?, missed_after = ?, silent_after = ?, privacy_policy_url = ?, remind_overdue_days = ? WHERE id = 'account'`, input.businessName.trim() || APP_NAME, input.checkinTime || "06:00", input.reminder || "day_before", input.missedAfter || 2, input.silentAfter || 14, input.privacyPolicyUrl.trim(), input.remindOverdueDays || 1);
}
export async function updateClient(db: DB, actor: Session, clientId: string, input: {
    status: string;
    tags: string;
    notes: string;
    targetSteps: number;
    targetSleep: number;
    waterTarget: number;
    countFluids?: boolean;
    checkinWeekday: number;
    price: string;
    schedule: string;
}) {
    assertCoach(actor);
    assertCanMutate(actor);
    await clientRow(db, clientId);
    const price = input.price.trim() === "" ? null : Number(input.price);
    await run(db, `UPDATE clients SET status = ?, tags = ?, notes = ?, target_steps = ?, target_sleep = ?, water_target_ml = ?, checkin_weekday = ?, price_gbp = ?, price_schedule = ?, subscription_active = ?, count_fluids = COALESCE(?, count_fluids) WHERE id = ?`, input.status, input.tags.trim(), input.notes.trim(), input.targetSteps || 8000, input.targetSleep || 7.5, input.waterTarget || 2500, input.checkinWeekday, price, input.schedule || "monthly", input.status === "active" ? 1 : 0, input.countFluids == null ? null : input.countFluids ? 1 : 0, clientId);
}
export async function threads(db: DB, actor: Session) {
    assertCoach(actor);
    const rows = await all<{
        id: string;
        name: string;
        client_id: string;
    }>(db, `SELECT t.id, t.client_id, u.name FROM threads t JOIN users u ON u.id = t.client_id WHERE u.deleted_at IS NULL ORDER BY u.name`);
    return (await Promise.all(rows.map(async (thread) => {
        const last = await get<{
            body: string;
            sent_at: string;
            sender_role: string;
        }>(db, `SELECT body, sent_at, sender_role FROM messages WHERE thread_id = ? ORDER BY sent_at DESC LIMIT 1`, thread.id);
        const unread = (await get<{
            n: number;
        }>(db, `SELECT COUNT(*) AS n FROM messages WHERE thread_id = ? AND sender_role = 'client' AND read_at IS NULL`, thread.id))?.n ?? 0;
        return { ...thread, last, unread };
    })));
}
export async function threadMessages(db: DB, actor: Session, clientId: string) {
    assertCanReadClient(actor, clientId);
    const thread = await get<{
        id: string;
    }>(db, `SELECT id FROM threads WHERE client_id = ?`, clientId);
    if (!thread)
        return [];
    return await all<{
        id: string;
        sender_role: string;
        body: string;
        sent_at: string;
        read_at: string | null;
    }>(db, `SELECT * FROM messages WHERE thread_id = ? ORDER BY sent_at`, thread.id);
}
export async function markThreadRead(db: DB, actor: Session, clientId: string) {
    assertCoach(actor);
    const thread = await get<{
        id: string;
    }>(db, `SELECT id FROM threads WHERE client_id = ?`, clientId);
    if (!thread)
        return;
    await run(db, `UPDATE messages SET read_at = ? WHERE thread_id = ? AND sender_role = 'client' AND read_at IS NULL`, new Date().toISOString(), thread.id);
}
export async function sendMessage(db: DB, actor: Session, clientId: string, body: string) {
    assertCanMutate(actor);
    assertCanReadClient(actor, clientId);
    const text = body.trim();
    if (!text)
        throw new ValidationError("Write a message first.");
    let thread = await get<{
        id: string;
    }>(db, `SELECT id FROM threads WHERE client_id = ?`, clientId);
    if (!thread) {
        const id = `thread_${clientId}`;
        await run(db, `INSERT INTO threads (id, client_id, coach_id) VALUES (?, ?, 'usr_coach')`, id, clientId);
        thread = { id };
    }
    const now = new Date().toISOString();
    await run(db, `INSERT INTO messages (id, thread_id, sender_role, body, sent_at) VALUES (?, ?, ?, ?, ?)`, nid("msg"), thread.id, actor.role, text, now);
    const recipient = actor.role === "coach" ? clientId : "usr_coach";
    const sender = actor.name;
    await run(db, `INSERT INTO notifications (id, user_id, title, body, href, created_at) VALUES (?, ?, ?, ?, ?, ?)`, nid("note"), recipient, `Message from ${sender}`, text.slice(0, 140), actor.role === "coach" ? "/chat" : `/messages?client=${clientId}`, now);
}
export async function notificationsFor(db: DB, actor: Session) {
    return await all<{
        id: string;
        title: string;
        body: string;
        href: string | null;
        created_at: string;
        read_at: string | null;
    }>(db, `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30`, actor.id);
}
export async function markNotificationRead(db: DB, actor: Session, id: string) {
    assertCanMutate(actor);
    await run(db, `UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?`, new Date().toISOString(), id, actor.id);
}
export async function prospects(db: DB, actor: Session) {
    assertCoach(actor);
    return await all(db, `SELECT * FROM prospects ORDER BY name`);
}
export async function resources(db: DB) {
    return await all<{
        id: string;
        title: string;
        kind: string;
        body: string;
    }>(db, `SELECT * FROM resources ORDER BY title`);
}
async function exportBody(db: DB, actor: Session, clientId: string) {
    assertCanReadClient(actor, clientId);
    const user = await get(db, `SELECT id, email, name, consent_at, consent_version, created_at FROM users WHERE id = ?`, clientId);
    const body: Record<string, unknown> = {
        app: APP_NAME,
        exportedAt: new Date().toISOString(),
        client: user,
        profile: await get(db, `SELECT * FROM clients WHERE id = ?`, clientId),
        checkins: await all(db, `SELECT * FROM checkins WHERE client_id = ? ORDER BY due_on`, clientId),
        answers: await all(db, `SELECT a.* FROM checkin_answers a JOIN checkins c ON c.id = a.checkin_id WHERE c.client_id = ?`, clientId),
        photos: await all(db, `SELECT p.id, p.pose, p.checkin_id, CASE WHEN p.image_data IS NULL THEN 'svg' ELSE 'image' END AS kind FROM checkin_photos p JOIN checkins c ON c.id = p.checkin_id WHERE c.client_id = ?`, clientId),
        dailyLogs: await all(db, `SELECT * FROM daily_logs WHERE client_id = ? ORDER BY log_date`, clientId),
        foodLogs: await all(db, `SELECT * FROM food_logs WHERE client_id = ? ORDER BY log_date`, clientId),
        workoutLogs: await all(db, `SELECT * FROM workout_logs WHERE client_id = ? ORDER BY log_date`, clientId),
        measurements: await all(db, `SELECT * FROM measurements WHERE client_id = ? ORDER BY taken_on`, clientId),
        messages: await threadMessages(db, actor, clientId),
    };
    if (canReadProtocol(actor))
        body.protocol = await listProtocol(db, actor, clientId);
    return body;
}
export async function exportClient(db: DB, actor: Session, clientId: string) {
    return await exportBody(db, actor, clientId);
}
export async function exportAll(db: DB, actor: Session) {
    assertCoach(actor);
    const ids = (await all<{
        id: string;
    }>(db, `SELECT id FROM clients`)).map((row) => row.id);
    return { app: APP_NAME, exportedAt: new Date().toISOString(), clients: (await Promise.all(ids.map(async (id) => await exportBody(db, actor, id)))) };
}
export async function deleteAccount(db: DB, actor: Session) {
    assertCanMutate(actor);
    if (actor.role !== "client" || !actor.clientId)
        throw new Forbidden("Only a client can delete their account here");
    await run(db, `DELETE FROM users WHERE id = ?`, actor.clientId);
}
export async function signupClient(db: DB, input: {
    name: string;
    email: string;
    password: string;
    consent: boolean;
}) {
    if (!input.consent)
        throw new ValidationError("Consent is required before an account can be created.");
    const email = input.email.trim().toLowerCase();
    const name = input.name.trim();
    if (!name || !email.includes("@") || input.password.trim().length < 8)
        throw new ValidationError("Name, a real email, and a password of at least 8 characters are required.");
    if (await get(db, `SELECT id FROM users WHERE email = ?`, email))
        throw new ValidationError("That email is already registered.");
    const id = nid("cli");
    const day = await today(db);
    const now = new Date().toISOString();
    await run(db, `INSERT INTO users (id, role, email, password_hash, name, consent_at, consent_version, created_at) VALUES (?, 'client', ?, ?, ?, ?, ?, ?)`, id, email, hashPassword(input.password), name, now, CONSENT_VERSION, now);
    await run(db, `INSERT INTO clients (
    id, coach_id, status, goal, started_on, checkin_weekday, tags, payment_label, price_schedule, subscription_active, notes,
    target_steps, target_sleep, water_target_ml, posing
  ) VALUES (?, 'usr_coach', 'active', 'New client', ?, 6, '', 'Offline', 'monthly', 1, '', 8000, 7.5, 2500, 0)`, id, day);
    await run(db, `INSERT INTO threads (id, client_id, coach_id) VALUES (?, ?, 'usr_coach')`, `thread_${id}`, id);
    await run(db, `INSERT INTO checkins (id, client_id, template_id, due_on, status) VALUES (?, ?, 'tpl_checkin', ?, 'due')`, nid("chk"), id, day);
    await run(db, `INSERT INTO notifications (id, user_id, title, body, href, created_at) VALUES (?, 'usr_coach', ?, 'They consented to health-data processing at signup.', ?, ?)`, nid("note"), `${name} created an account`, `/clients/${id}`, now);
    const { ensureGutDrink } = await import("./phase2.js");
    await ensureGutDrink(db, id);
    return await login(db, email, input.password);
}
export async function buildClientHome(db: DB, actor: Session) {
    if (!actor.clientId)
        throw new Forbidden("Client only");
    const row = await clientRow(db, actor.clientId);
    const day = await today(db);
    const phase = await get<{
        name: string;
    }>(db, `SELECT name FROM phases WHERE client_id = ? AND active = 1`, row.id);
    const checkin = await get<{
        id: string;
        status: string;
        due_on: string;
        feedback: string | null;
        submitted_at: string | null;
    }>(db, `SELECT id, status, due_on, feedback, submitted_at FROM checkins WHERE client_id = ? AND due_on <= ? ORDER BY due_on DESC LIMIT 1`, row.id, day);
    const daily = await get<{
        steps: number | null;
        sleep_hours: number | null;
        water_ml: number | null;
        weight_kg: number | null;
        adherence: number | null;
        cardio_min: number | null;
        soreness: number | null;
        energy: number | null;
        resting_hr: number | null;
        health_source: string | null;
    }>(db, `SELECT steps, sleep_hours, water_ml, weight_kg, adherence, cardio_min, soreness, energy, resting_hr, health_source FROM daily_logs WHERE client_id = ? AND log_date = ?`, row.id, day);
    const programme = row.programme_id ? await getProgramme(db, actor, row.programme_id) : null;
    const weekday = weekdayMon0(day);
    const workout = programme?.workouts.find((item) => item.weekday === weekday) ?? null;
    const logged = workout ? Boolean(await get(db, `SELECT id FROM workout_logs WHERE client_id = ? AND log_date = ?`, row.id, day)) : false;
    const plan = row.nutrition_plan_id ? await getPlan(db, actor, row.nutrition_plan_id) : null;
    const dayPlan = plan?.days.find((item) => item.name === (workout ? "Training day" : "Rest day")) ?? plan?.days[0] ?? null;
    const unreadMessages = (await get<{
        n: number;
    }>(db, `SELECT COUNT(*) AS n FROM messages m JOIN threads t ON t.id = m.thread_id WHERE t.client_id = ? AND m.sender_role = 'coach' AND m.read_at IS NULL`, row.id))?.n ?? 0;
    const unreadNotifications = (await get<{
        n: number;
    }>(db, `SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL`, row.id))?.n ?? 0;
    const phase2 = await import("./phase2.js");
    const hydration = await phase2.hydrationFor(db, row.id, day);
    const recovery = await phase2.recoveryFor(db, row.id, day);
    if (daily) daily.water_ml = hydration.ml;
    return {
        viewOnly: actor.viewOnly,
        today: day,
        todayLabel: formatPretty(day),
        client: {
            id: row.id,
            name: row.name,
            goal: row.goal,
            phase: phase?.name ?? "",
            subscriptionActive: row.subscription_active === 1,
            targets: { steps: row.target_steps, sleep: row.target_sleep, water: row.water_target_ml },
        },
        checkin: checkin ? { ...checkin, dueLabel: formatPretty(checkin.due_on) } : null,
        daily: daily ?? null,
        workout: workout ? {
            id: workout.id,
            name: workout.name,
            logged,
            minutes: workout.minutes,
            exercises: workout.exercises.map((exercise) => ({ name: exercise.name, sets: exercise.sets.length, muscle: exercise.muscle })),
        } : null,
        dayPlan: dayPlan ? {
            name: dayPlan.name,
            totals: dayPlan.computed,
            meals: dayPlan.meals.map((meal) => ({ name: meal.name, totals: meal.totals })),
        } : null,
        unreadMessages,
        unreadNotifications,
        cycle: await cycleBundle(db, row.id, day),
        meals: await mealSchedule(db, row.id),
        guide: await guideFor(db, row.id),
        hydration,
        recovery,
    };
}
export async function clientMealPlan(db: DB, actor: Session) {
    if (!actor.clientId)
        throw new Forbidden("Client only");
    const row = await clientRow(db, actor.clientId);
    if (!row.nutrition_plan_id)
        return null;
    const plan = await getPlan(db, actor, row.nutrition_plan_id);
    return { id: plan.id, name: plan.name, notes: plan.notes, days: plan.days.map((day) => ({ name: day.name, computed: day.computed, meals: day.meals })) };
}
export async function clientProgramme(db: DB, actor: Session) {
    if (!actor.clientId)
        throw new Forbidden("Client only");
    const row = await clientRow(db, actor.clientId);
    if (!row.programme_id)
        return null;
    const programme = await getProgramme(db, actor, row.programme_id);
    const day = await today(db);
    return {
        ...programme,
        todayWeekday: weekdayMon0(day),
        history: await all<{
            exercise_id: string;
            log_date: string;
            set_number: number;
            reps: number | null;
            weight_kg: number | null;
            workout_name: string;
        }>(db, `SELECT sl.exercise_id, wl.log_date, sl.set_number, sl.reps, sl.weight_kg, wl.workout_name
       FROM set_logs sl JOIN workout_logs wl ON wl.id = sl.workout_log_id
       WHERE wl.client_id = ? ORDER BY wl.log_date DESC, sl.set_number DESC LIMIT 400`, row.id),
    };
}
export async function clientSupplements(db: DB, actor: Session) {
    if (!actor.clientId)
        throw new Forbidden("Client only");
    const row = await clientRow(db, actor.clientId);
    if (!row.supplement_plan_id)
        return null;
    return await supplementPlan(db, actor, row.supplement_plan_id);
}
export async function clientCheckin(db: DB, actor: Session) {
    if (!actor.clientId)
        throw new Forbidden("Client only");
    const day = await today(db);
    const template = await templateDetail(db, { ...actor, role: "coach", viewOnly: false, clientId: null, id: "usr_coach" }, "tpl_checkin");
    const current = await get<{
        id: string;
        status: string;
        due_on: string;
        feedback: string | null;
    }>(db, `SELECT id, status, due_on, feedback FROM checkins WHERE client_id = ? AND status IN ('due', 'overdue', 'submitted', 'reviewed') ORDER BY due_on DESC LIMIT 1`, actor.clientId);
    const previous = await get<{
        id: string;
    }>(db, `SELECT id FROM checkins WHERE client_id = ? AND status IN ('submitted', 'reviewed') AND id != COALESCE(?, '') ORDER BY due_on DESC LIMIT 1`, actor.clientId, current?.id ?? "");
    const previousPhotos = (previous
        ? await all<{
            pose: string;
            svg: string | null;
            image_data: string | null;
            media_id: string | null;
        }>(db, `SELECT pose, svg, image_data, media_id FROM checkin_photos WHERE checkin_id = ?`, previous.id) : []).map((photo) => ({
        ...photo,
        url: photo.media_id ? mediaUrl(photo.media_id) : photo.image_data?.startsWith("/") ? photo.image_data : null,
    }));
    const detail = current && (current.status === "submitted" || current.status === "reviewed") ? await checkinDetail(db, actor, current.id) : null;
    const phase2 = await import("./phase2.js");
    return { today: day, template, current, previousPhotos, detail, cycle: await cycleView(db, actor.clientId, day), hydration: await phase2.hydrationFor(db, actor.clientId, day), recovery: await phase2.recoveryFor(db, actor.clientId, day) };
}
export async function submitCheckin(db: DB, actor: Session, input: {
    answers: Record<string, string | number | null>;
    photos: {
        pose: Pose;
        imageData?: string | null;
        svg?: string | null;
    }[];
}) {
    assertCanMutate(actor);
    if (!actor.clientId)
        throw new Forbidden("Client only");
    const day = await today(db);
    const already = await get(db, `SELECT id FROM checkins WHERE client_id = ? AND status IN ('submitted', 'reviewed') AND substr(COALESCE(submitted_at, ''), 1, 10) = ?`, actor.clientId, day);
    if (already)
        throw new ValidationError("Today's check-in is already in.");
    let current = await get<{
        id: string;
        status: string;
        due_on: string;
    }>(db, `SELECT id, status, due_on FROM checkins WHERE client_id = ? AND status IN ('due', 'overdue') ORDER BY due_on DESC LIMIT 1`, actor.clientId);
    if (!current) {
        const id = nid("chk");
        await run(db, `INSERT INTO checkins (id, client_id, template_id, due_on, status) VALUES (?, ?, 'tpl_checkin', ?, 'due')`, id, actor.clientId, day);
        current = { id, status: "due", due_on: day };
    }
    const number = (key: string) => {
        const value = input.answers[key];
        if (value == null || value === "")
            return null;
        const parsed = typeof value === "number" ? value : Number(value);
        return Number.isFinite(parsed) ? parsed : null;
    };
    const weight = number("weight_kg");
    if (weight == null)
        throw new ValidationError("Bodyweight has to be a number.");
    await run(db, `DELETE FROM checkin_answers WHERE checkin_id = ?`, current.id);
    await run(db, `DELETE FROM checkin_photos WHERE checkin_id = ?`, current.id);
    for (const [key, value] of Object.entries(input.answers)) {
        if (value == null || value === "")
            continue;
        const parsed = typeof value === "number" ? value : Number(value);
        const isNumber = typeof value === "number" || (typeof value === "string" && value.trim() !== "" && Number.isFinite(parsed) && key !== "stress" && key !== "off_plan" && key !== "win" && key !== "struggle");
        await run(db, `INSERT INTO checkin_answers (id, checkin_id, question_key, number_value, text_value) VALUES (?, ?, ?, ?, ?)`, nid("ans"), current.id, key, isNumber ? (typeof value === "number" ? value : parsed) : null, isNumber ? null : String(value));
    }
    const measurement: Record<string, number | null> = {};
    let anyMeasurement = false;
    for (const key of MEASUREMENT_KEYS) {
        const value = number(key);
        measurement[key] = value;
        if (value != null)
            anyMeasurement = true;
    }
    if (anyMeasurement) {
        await run(db, `INSERT INTO measurements (id, client_id, taken_on, neck, shoulders, chest, arm_left, arm_right, forearm_left, forearm_right, waist, hips, glutes, thigh_left, thigh_right, calf_left, calf_right)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, nid("meas"), actor.clientId, day, measurement.neck, measurement.shoulders, measurement.chest, measurement.arm_left, measurement.arm_right, measurement.forearm_left, measurement.forearm_right, measurement.waist, measurement.hips, measurement.glutes, measurement.thigh_left, measurement.thigh_right, measurement.calf_left, measurement.calf_right);
    }
    for (const photo of input.photos) {
        if (!photo.imageData && !photo.svg)
            continue;
        await run(db, `INSERT INTO checkin_photos (id, checkin_id, pose, svg, image_data) VALUES (?, ?, ?, ?, ?)`, nid("pic"), current.id, photo.pose, photo.svg ?? null, photo.imageData ?? null);
    }
    const now = new Date().toISOString();
    await run(db, `UPDATE checkins SET status = 'submitted', submitted_at = ?, weight_kg = ?, steps = ?, sleep_hours = ?, energy = ?, soreness = ? WHERE id = ?`, now, weight, number("avg_steps"), number("sleep_hours"), number("energy"), number("soreness"), current.id);
    const existing = await get<{
        weight_kg: number | null;
    }>(db, `SELECT weight_kg FROM daily_logs WHERE client_id = ? AND log_date = ?`, actor.clientId, day);
    if (!existing) {
        await run(db, `INSERT INTO daily_logs (id, client_id, log_date, steps, sleep_hours, weight_kg, energy, soreness) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, nid("day"), actor.clientId, day, number("avg_steps"), number("sleep_hours"), weight, number("energy"), number("soreness"));
    }
    const client = await clientRow(db, actor.clientId);
    await run(db, `INSERT INTO notifications (id, user_id, title, body, href, created_at) VALUES ('usr_note_' || ?, 'usr_coach', ?, 'The check-in is waiting for feedback.', ?, ?)`, current.id, `${client.name} submitted a check-in`, `/clients/${client.id}/check-ins/${current.id}`, now);
    return current.id;
}
export async function upsertDaily(db: DB, actor: Session, input: {
    date?: string;
    steps?: number | null;
    sleepHours?: number | null;
    waterMl?: number | null;
    weightKg?: number | null;
    adherence?: number | null;
    cardioMin?: number | null;
    soreness?: number | null;
    energy?: number | null;
}) {
    assertCanMutate(actor);
    if (!actor.clientId)
        throw new Forbidden("Client only");
    const date = input.date || await today(db);
    const existing = await get<{
        id: string;
    }>(db, `SELECT id FROM daily_logs WHERE client_id = ? AND log_date = ?`, actor.clientId, date);
    if (existing) {
        await run(db, `UPDATE daily_logs SET steps = ?, sleep_hours = ?, weight_kg = ?, adherence = ?, cardio_min = ?, soreness = ?, energy = ? WHERE id = ?`, input.steps ?? null, input.sleepHours ?? null, input.weightKg ?? null, input.adherence ?? null, input.cardioMin ?? null, input.soreness ?? null, input.energy ?? null, existing.id);
    }
    else {
        await run(db, `INSERT INTO daily_logs (id, client_id, log_date, steps, sleep_hours, weight_kg, adherence, cardio_min, soreness, energy) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, nid("day"), actor.clientId, date, input.steps ?? null, input.sleepHours ?? null, input.weightKg ?? null, input.adherence ?? null, input.cardioMin ?? null, input.soreness ?? null, input.energy ?? null);
    }
    if (input.waterMl != null && Number.isFinite(input.waterMl)) {
        const { setWaterTotal } = await import("./phase2.js");
        await setWaterTotal(db, actor.clientId, date, input.waterMl);
    }
}
export async function foodLogs(db: DB, actor: Session, date: string) {
    if (!actor.clientId)
        throw new Forbidden("Client only");
    const lines = await all<{
        id: string;
        meal_name: string | null;
        amount: number;
    } & FoodRow>(db, `SELECT fl.id, fl.meal_name, fl.amount, f.* FROM food_logs fl JOIN foods f ON f.id = fl.food_id WHERE fl.client_id = ? AND fl.log_date = ?`, actor.clientId, date);
    const foods = lines.map((line) => {
        const food = foodFromRow(line);
        return { id: line.id, meal: line.meal_name, name: food.name, amountLabel: formatAmount(food, line.amount), ...presentTotals(scaleFood(food, line.amount)) };
    });
    return { date, foods, totals: presentTotals(foods.reduce((sum, line) => addTotals(sum, line), emptyTotals())) };
}
export async function addFoodLog(db: DB, actor: Session, input: {
    date?: string;
    foodId: string;
    amount: number;
    mealName?: string;
}) {
    assertCanMutate(actor);
    if (!actor.clientId)
        throw new Forbidden("Client only");
    if (!(input.amount > 0))
        throw new ValidationError("Enter an amount above zero.");
    const food = await get<FoodRow>(db, `SELECT * FROM foods WHERE id = ?`, input.foodId);
    if (!food)
        throw new NotFound("That food is not in the library");
    const date = input.date || await today(db);
    await run(db, `INSERT INTO food_logs (id, client_id, log_date, meal_name, food_id, amount) VALUES (?, ?, ?, ?, ?, ?)`, nid("flog"), actor.clientId, date, input.mealName ?? "Logged", input.foodId, input.amount);
    return presentTotals(scaleFood(foodFromRow(food), input.amount));
}
export async function logWorkout(db: DB, actor: Session, input: {
    workoutId: string;
    sets: {
        exerciseId: string;
        setNumber: number;
        reps: number | null;
        weightKg: number | null;
    }[];
}) {
    assertCanMutate(actor);
    if (!actor.clientId)
        throw new Forbidden("Client only");
    const workout = await get<{
        id: string;
        name: string;
        programme_id: string;
    }>(db, `SELECT id, name, programme_id FROM workouts WHERE id = ?`, input.workoutId);
    if (!workout)
        throw new NotFound("No such workout");
    const owns = await get(db, `SELECT id FROM programmes WHERE id = ? AND client_id = ?`, workout.programme_id, actor.clientId);
    if (!owns)
        throw new Forbidden("That workout is not on your programme");
    const date = await today(db);
    const existing = await get<{
        id: string;
    }>(db, `SELECT id FROM workout_logs WHERE client_id = ? AND log_date = ? AND workout_id = ?`, actor.clientId, date, workout.id);
    const logId = existing?.id ?? nid("wlog");
    if (!existing)
        await run(db, `INSERT INTO workout_logs (id, client_id, log_date, workout_id, workout_name) VALUES (?, ?, ?, ?, ?)`, logId, actor.clientId, date, workout.id, workout.name);
    else
        await run(db, `DELETE FROM set_logs WHERE workout_log_id = ?`, logId);
    for (const set of input.sets) {
        await run(db, `INSERT INTO set_logs (id, workout_log_id, exercise_id, set_number, reps, weight_kg) VALUES (?, ?, ?, ?, ?, ?)`, nid("slog"), logId, set.exerciseId, set.setNumber, set.reps, set.weightKg);
    }
}
export async function recentDaily(db: DB, actor: Session) {
    if (!actor.clientId)
        throw new Forbidden("Client only");
    const day = await today(db);
    const rows = await all<{ log_date: string; water_ml: number | null }>(db, `SELECT * FROM daily_logs WHERE client_id = ? AND log_date >= ? ORDER BY log_date`, actor.clientId, addDays(day, -14));
    const drinks = await all<{ log_date: string; kind: string; ml: number; caffeine_mg: number }>(db, `SELECT log_date, kind, ml, caffeine_mg FROM drink_logs WHERE client_id = ? AND log_date >= ?`, actor.clientId, addDays(day, -14));
    const client = await get<{ count_fluids: number }>(db, `SELECT count_fluids FROM clients WHERE id = ?`, actor.clientId);
    const countFluids = (client?.count_fluids ?? 1) === 1;
    for (const row of rows) {
        const dayDrinks = drinks.filter((item) => item.log_date === row.log_date);
        if (dayDrinks.length) row.water_ml = hydrationTotals(dayDrinks.map((item) => ({ kind: item.kind, ml: item.ml, caffeineMg: item.caffeine_mg })), countFluids).ml;
    }
    return rows;
}
export { today, canReadClient };
