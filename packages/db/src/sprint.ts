import {
    Forbidden,
    PHASE_GUIDES,
    assertCanMutate,
    assertCanReadClient,
    assertCoach,
    canReadProtocol,
    cycleStatus,
    eatCopy,
    leadUpOn,
    londonTime,
    mealLogged,
    nudgeCopy,
    reminderSlot,
    spacedMeals,
    weeklyMg,
    type CycleStatus,
    type MealSlot,
} from "@coach/shared";
import { COMPOUND_CATALOG, FAQ_CATALOG, SUPPLEMENT_CATALOG } from "./catalog.js";
import { all, get, nid, run, type DB } from "./sql.js";
import type { Session } from "./store.js";

export async function seedSprint(db: DB, today: string) {
    for (const [id, name, category, unit, dose, detail] of SUPPLEMENT_CATALOG) {
        await run(
            db,
            `INSERT INTO supplements (id, name, brand, category, unit, typical_dose, detail)
       VALUES (?, ?, 'Generic', ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, unit = EXCLUDED.unit, typical_dose = EXCLUDED.typical_dose, detail = EXCLUDED.detail`,
            id, name, category, unit, dose, detail,
        );
    }
    for (const [id, name, category, ester, unit, frequencies, halfLife, markers] of COMPOUND_CATALOG) {
        await run(
            db,
            `INSERT INTO compounds (id, name, category, ester, unit, frequencies, half_life, markers)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, ester = EXCLUDED.ester, unit = EXCLUDED.unit, frequencies = EXCLUDED.frequencies, half_life = EXCLUDED.half_life, markers = EXCLUDED.markers`,
            id, name, category, ester, unit, frequencies, halfLife, markers,
        );
    }
    const faqs = await get<{ n: number }>(db, `SELECT COUNT(*) AS n FROM faqs`);
    if ((faqs?.n ?? 0) === 0) {
        for (const [index, [category, question, answer]] of FAQ_CATALOG.entries()) {
            await run(db, `INSERT INTO faqs (id, category, question, answer, sort, published) VALUES (?, ?, ?, ?, ?, 1)`, `faq_${index + 1}`, category, question, answer, index);
        }
    }
    await run(
        db,
        `UPDATE clients SET cycle_opt_in = 1, cycle_length = 28, period_length = 5, last_period_start = ? WHERE id = 'cli_riley' AND (last_period_start IS NULL OR last_period_start = '')`,
        "2026-11-23",
    );
    const heavy = await all<{ id: string; weight_kg: number }>(db, `SELECT id, weight_kg FROM daily_logs WHERE client_id = 'cli_riley' AND log_date >= '2026-12-13' AND weight_kg IS NOT NULL AND weight_kg < 58.4`);
    for (const row of heavy) {
        await run(db, `UPDATE daily_logs SET weight_kg = ? WHERE id = ?`, Math.round((row.weight_kg + 1.3) * 10) / 10, row.id);
    }
    for (const clientId of ["cli_riley", "cli_alex"]) {
        const existing = await get(db, `SELECT client_id FROM meal_schedules WHERE client_id = ?`, clientId);
        if (!existing) {
            await run(db, `INSERT INTO meal_schedules (client_id, wake_time, sleep_time, meal_count) VALUES (?, '08:00', '23:00', 4)`, clientId);
        }
    }
    await run(db, `UPDATE protocols SET compound_id = 'cmp_test_e', unit = 'mg', weekly_mg = 300 WHERE id = 'prot_quinn_1' AND compound_id IS NULL`);
    await run(db, `UPDATE protocols SET compound_id = 'cmp_hcg', unit = 'IU' WHERE id = 'prot_quinn_2' AND compound_id IS NULL`);
    void today;
}

type CycleRow = { cycle_opt_in: number; cycle_length: number; period_length: number; last_period_start: string | null; sex: string | null };

async function cycleRow(db: DB, clientId: string) {
    return await get<CycleRow>(db, `SELECT cycle_opt_in, cycle_length, period_length, last_period_start, sex FROM clients WHERE id = ?`, clientId);
}

export async function cycleView(db: DB, clientId: string, today: string): Promise<CycleStatus | null> {
    const row = await cycleRow(db, clientId);
    if (!row) return null;
    return cycleStatus({
        today,
        optedIn: row.cycle_opt_in === 1,
        lastStart: row.last_period_start ?? "",
        cycleLength: row.cycle_length,
        periodLength: row.period_length,
    });
}

export async function cycleBundle(db: DB, clientId: string, today: string) {
    const status = await cycleView(db, clientId, today);
    const weights = await all<{ log_date: string; weight_kg: number }>(db, `SELECT log_date, weight_kg FROM daily_logs WHERE client_id = ? AND weight_kg IS NOT NULL ORDER BY log_date DESC LIMIT 28`, clientId);
    const row = await cycleRow(db, clientId);
    const points = weights.reverse();
    const leadUpDates = row ? points.filter((point) => leadUpOn(point.log_date, {
        optedIn: row.cycle_opt_in === 1,
        lastStart: row.last_period_start ?? "",
        cycleLength: row.cycle_length,
        periodLength: row.period_length,
    })).map((point) => point.log_date) : [];
    return {
        status,
        phases: PHASE_GUIDES,
        sex: row?.sex ?? null,
        weights: points.map((point) => ({ date: point.log_date, value: point.weight_kg })),
        leadUpDates,
        lastStart: row?.last_period_start ?? "",
    };
}

export async function saveCycle(db: DB, actor: Session, clientId: string, input: { optIn: boolean; cycleLength: number; periodLength: number; lastStart: string }) {
    assertCanReadClient(actor, clientId);
    assertCanMutate(actor);
    await run(
        db,
        `UPDATE clients SET cycle_opt_in = ?, cycle_length = ?, period_length = ?, last_period_start = ? WHERE id = ?`,
        input.optIn ? 1 : 0,
        input.cycleLength || 28,
        input.periodLength || 5,
        input.lastStart || null,
        clientId,
    );
}

export async function mealSchedule(db: DB, clientId: string): Promise<{ wake: string; sleep: string; count: number; meals: MealSlot[] } | null> {
    const row = await get<{ wake_time: string; sleep_time: string; meal_count: number }>(db, `SELECT wake_time, sleep_time, meal_count FROM meal_schedules WHERE client_id = ?`, clientId);
    if (!row) return null;
    return { wake: row.wake_time, sleep: row.sleep_time, count: row.meal_count, meals: spacedMeals(row.wake_time, row.sleep_time, row.meal_count) };
}

export async function saveMealSchedule(db: DB, actor: Session, clientId: string, input: { wake: string; sleep: string; count: number }) {
    assertCanReadClient(actor, clientId);
    assertCanMutate(actor);
    const meals = spacedMeals(input.wake, input.sleep, input.count);
    await run(
        db,
        `INSERT INTO meal_schedules (client_id, wake_time, sleep_time, meal_count) VALUES (?, ?, ?, ?)
     ON CONFLICT (client_id) DO UPDATE SET wake_time = EXCLUDED.wake_time, sleep_time = EXCLUDED.sleep_time, meal_count = EXCLUDED.meal_count`,
        clientId, meals[0] ? input.wake : "08:00", input.sleep || "23:00", meals.length,
    );
}

export type MealJobItem = { clientId: string; name: string; meal: string; kind: "eat" | "nudge"; status: "sent" | "suppressed"; title: string; body: string };

export async function runMealReminders(db: DB, today: string, clock: string): Promise<{ sent: MealJobItem[]; suppressed: MealJobItem[]; duplicates: number }> {
    const people = await all<{ id: string; name: string; wake_time: string; sleep_time: string; meal_count: number }>(
        db,
        `SELECT u.id, u.name, m.wake_time, m.sleep_time, m.meal_count
     FROM meal_schedules m JOIN users u ON u.id = m.client_id JOIN clients c ON c.id = u.id
     WHERE u.deleted_at IS NULL AND c.status = 'active'`,
    );
    const sent: MealJobItem[] = [];
    const suppressed: MealJobItem[] = [];
    let duplicates = 0;
    for (const person of people) {
        const meals = spacedMeals(person.wake_time, person.sleep_time, person.meal_count);
        const names = (await all<{ meal_name: string | null }>(db, `SELECT meal_name FROM food_logs WHERE client_id = ? AND log_date = ?`, person.id, today)).map((row) => row.meal_name ?? "");
        for (const meal of meals) {
            const kind = reminderSlot(clock, meal.time);
            if (!kind) continue;
            const already = await get(db, `SELECT id FROM meal_reminder_log WHERE client_id = ? AND log_date = ? AND meal_index = ? AND kind = ?`, person.id, today, meal.index, kind);
            if (already) {
                duplicates += 1;
                continue;
            }
            const logged = mealLogged(meal, names);
            const copy = kind === "eat" ? eatCopy(meal) : nudgeCopy(meal);
            if (kind === "nudge" && logged) {
                await run(db, `INSERT INTO meal_reminder_log (id, client_id, log_date, meal_index, kind, status, created_at) VALUES (?, ?, ?, ?, 'nudge', 'suppressed', ?)`, nid("meal"), person.id, today, meal.index, new Date().toISOString());
                suppressed.push({ clientId: person.id, name: person.name, meal: meal.label, kind, status: "suppressed", title: copy.title, body: copy.body });
                continue;
            }
            await run(db, `INSERT INTO meal_reminder_log (id, client_id, log_date, meal_index, kind, status, created_at) VALUES (?, ?, ?, ?, ?, 'sent', ?)`, nid("meal"), person.id, today, meal.index, kind, new Date().toISOString());
            await run(db, `INSERT INTO notifications (id, user_id, title, body, href, created_at) VALUES (?, ?, ?, ?, '/plan', ?)`, nid("note"), person.id, copy.title, copy.body, new Date().toISOString());
            sent.push({ clientId: person.id, name: person.name, meal: meal.label, kind, status: "sent", title: copy.title, body: copy.body });
        }
    }
    return { sent, suppressed, duplicates };
}

export function clockOrLondon(value: string | undefined, date = new Date()): string {
    return /^\d{2}:\d{2}$/.test(value ?? "") ? value! : londonTime(date);
}

export async function listSchedules(db: DB, actor: Session) {
    assertCoach(actor);
    const rows = await all<{ id: string; name: string; wake_time: string | null; sleep_time: string | null; meal_count: number | null }>(
        db,
        `SELECT u.id, u.name, m.wake_time, m.sleep_time, m.meal_count
     FROM users u JOIN clients c ON c.id = u.id
     LEFT JOIN meal_schedules m ON m.client_id = u.id
     WHERE u.deleted_at IS NULL AND c.status = 'active' ORDER BY u.name`,
    );
    return rows.map((row) => ({
        id: row.id,
        name: row.name,
        wake: row.wake_time ?? "08:00",
        sleep: row.sleep_time ?? "23:00",
        count: row.meal_count ?? 4,
        meals: spacedMeals(row.wake_time ?? "08:00", row.sleep_time ?? "23:00", row.meal_count ?? 4),
        set: row.wake_time != null,
    }));
}

export async function searchSupplements(db: DB, query = "", category = "") {
    const like = `%${query.trim().toLowerCase()}%`;
    return await all<{ id: string; name: string; category: string; unit: string; typical_dose: string | null; detail: string | null }>(
        db,
        `SELECT id, name, category, unit, typical_dose, detail FROM supplements
     WHERE (? = '' OR LOWER(name) LIKE ? OR LOWER(category) LIKE ?)
       AND (? = '' OR category = ?)
     ORDER BY category, name`,
        query.trim(), like, like, category, category,
    );
}

export async function addStackItem(db: DB, actor: Session, input: { clientId: string; supplementId: string; amount: string; timing: string; notes: string }) {
    assertCoach(actor);
    assertCanMutate(actor);
    if (!input.amount.trim()) return;
    let plan = await get<{ id: string }>(db, `SELECT supplement_plan_id AS id FROM clients WHERE id = ?`, input.clientId);
    let planId = plan?.id ?? null;
    if (!planId) {
        planId = nid("sup");
        await run(db, `INSERT INTO supplement_plans (id, name, client_id, is_template, notes) VALUES (?, 'Daily stack', ?, 0, 'Built from the library.')`, planId, input.clientId);
        await run(db, `UPDATE clients SET supplement_plan_id = ? WHERE id = ?`, planId, input.clientId);
    }
    const sort = (await get<{ n: number }>(db, `SELECT COALESCE(MAX(sort), -1) + 1 AS n FROM supplement_items WHERE plan_id = ?`, planId))?.n ?? 0;
    await run(db, `INSERT INTO supplement_items (id, plan_id, supplement_id, amount, timing, sort, notes) VALUES (?, ?, ?, ?, ?, ?, ?)`, nid("item"), planId, input.supplementId, input.amount.trim(), input.timing.trim(), sort, input.notes.trim());
}

export async function saveStackTemplate(db: DB, actor: Session, input: { clientId: string; name: string }) {
    assertCoach(actor);
    assertCanMutate(actor);
    const plan = await get<{ id: string }>(db, `SELECT supplement_plan_id AS id FROM clients WHERE id = ?`, input.clientId);
    if (!plan?.id) return;
    const items = await all<{ supplement_id: string; amount: string; timing: string | null; notes: string | null }>(db, `SELECT supplement_id, amount, timing, notes FROM supplement_items WHERE plan_id = ? ORDER BY sort`, plan.id);
    const id = nid("sup");
    await run(db, `INSERT INTO supplement_plans (id, name, client_id, is_template, notes) VALUES (?, ?, NULL, 1, 'Saved from a client stack.')`, id, input.name.trim() || "Stack");
    for (const [index, item] of items.entries()) {
        await run(db, `INSERT INTO supplement_items (id, plan_id, supplement_id, amount, timing, sort, notes) VALUES (?, ?, ?, ?, ?, ?, ?)`, nid("item"), id, item.supplement_id, item.amount, item.timing, index, item.notes);
    }
}

export async function applyStackTemplate(db: DB, actor: Session, clientId: string, templateId: string) {
    assertCoach(actor);
    assertCanMutate(actor);
    const template = await get<{ id: string }>(db, `SELECT id FROM supplement_plans WHERE id = ? AND is_template = 1`, templateId);
    if (!template) return;
    const items = await all<{ supplement_id: string; amount: string; timing: string | null; notes: string | null }>(db, `SELECT supplement_id, amount, timing, notes FROM supplement_items WHERE plan_id = ? ORDER BY sort`, templateId);
    let planId = (await get<{ id: string }>(db, `SELECT supplement_plan_id AS id FROM clients WHERE id = ?`, clientId))?.id ?? null;
    if (!planId) {
        planId = nid("sup");
        await run(db, `INSERT INTO supplement_plans (id, name, client_id, is_template, notes) VALUES (?, 'Daily stack', ?, 0, '')`, planId, clientId);
        await run(db, `UPDATE clients SET supplement_plan_id = ? WHERE id = ?`, planId, clientId);
    }
    await run(db, `DELETE FROM supplement_items WHERE plan_id = ?`, planId);
    for (const [index, item] of items.entries()) {
        await run(db, `INSERT INTO supplement_items (id, plan_id, supplement_id, amount, timing, sort, notes) VALUES (?, ?, ?, ?, ?, ?, ?)`, nid("item"), planId, item.supplement_id, item.amount, item.timing, index, item.notes);
    }
}

export type Compound = { id: string; name: string; category: string; ester: string | null; unit: string; frequencies: string; half_life: string; markers: string };

export async function listCompounds(db: DB, actor: Session) {
    if (!canReadProtocol(actor)) throw new Forbidden("The compound list is private to the coach");
    return await all<Compound>(db, `SELECT id, name, category, ester, unit, frequencies, half_life, markers FROM compounds ORDER BY category, name`);
}

export async function listFaqs(db: DB, actor: Session | null, query = "") {
    const coach = actor ? canReadProtocol(actor) : false;
    const like = `%${query.trim().toLowerCase()}%`;
    return await all<{ id: string; category: string; question: string; answer: string; sort: number; published: number }>(
        db,
        `SELECT id, category, question, answer, sort, published FROM faqs
     WHERE (? = 1 OR published = 1)
       AND (? = '' OR LOWER(question) LIKE ? OR LOWER(answer) LIKE ? OR LOWER(category) LIKE ?)
     ORDER BY sort, question`,
        coach ? 1 : 0, query.trim(), like, like, like,
    );
}

export async function saveFaq(db: DB, actor: Session, input: { id?: string; category: string; question: string; answer: string; published: boolean }) {
    assertCoach(actor);
    assertCanMutate(actor);
    if (!input.question.trim() || !input.answer.trim()) return;
    if (input.id) {
        await run(db, `UPDATE faqs SET category = ?, question = ?, answer = ?, published = ? WHERE id = ?`, input.category.trim() || "General", input.question.trim(), input.answer.trim(), input.published ? 1 : 0, input.id);
        return;
    }
    const sort = (await get<{ n: number }>(db, `SELECT COALESCE(MAX(sort), -1) + 1 AS n FROM faqs`))?.n ?? 0;
    await run(db, `INSERT INTO faqs (id, category, question, answer, sort, published) VALUES (?, ?, ?, ?, ?, ?)`, nid("faq"), input.category.trim() || "General", input.question.trim(), input.answer.trim(), sort, input.published ? 1 : 0);
}

export async function deleteFaq(db: DB, actor: Session, id: string) {
    assertCoach(actor);
    assertCanMutate(actor);
    await run(db, `DELETE FROM faqs WHERE id = ?`, id);
}

export async function moveFaq(db: DB, actor: Session, id: string, direction: -1 | 1) {
    assertCoach(actor);
    assertCanMutate(actor);
    const rows = await all<{ id: string; sort: number }>(db, `SELECT id, sort FROM faqs ORDER BY sort, question`);
    const index = rows.findIndex((row) => row.id === id);
    const swap = rows[index + direction];
    if (index < 0 || !swap) return;
    await run(db, `UPDATE faqs SET sort = ? WHERE id = ?`, swap.sort, rows[index].id);
    await run(db, `UPDATE faqs SET sort = ? WHERE id = ?`, rows[index].sort, swap.id);
}

export async function guideFor(db: DB, userId: string) {
    const row = await get<{ coach_dismissed: number; client_dismissed: number }>(db, `SELECT coach_dismissed, client_dismissed FROM guide_state WHERE user_id = ?`, userId);
    return { coachDismissed: row?.coach_dismissed === 1, clientDismissed: row?.client_dismissed === 1 };
}

export async function setGuide(db: DB, userId: string, which: "coach" | "client", dismissed: boolean) {
    const column = which === "coach" ? "coach_dismissed" : "client_dismissed";
    await run(db, `INSERT INTO guide_state (user_id, ${column}) VALUES (?, ?) ON CONFLICT (user_id) DO UPDATE SET ${column} = EXCLUDED.${column}`, userId, dismissed ? 1 : 0);
}

export function weeklyFor(dose: string, frequency: string, unit: string | null) {
    return weeklyMg(dose, frequency, unit ?? "mg");
}
