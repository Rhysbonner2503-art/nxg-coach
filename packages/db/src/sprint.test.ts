import { describe, expect, it } from "vitest";
import { Forbidden } from "@coach/shared";
import { get, openMemory, run } from "./sql.js";
import { seed } from "./seed.js";
import { buildClientHome, exportClient, listProtocol, login } from "./store.js";
import { addStackItem, deleteFaq, listCompounds, listFaqs, moveFaq, runMealReminders, saveFaq, saveMealSchedule, searchSupplements } from "./sprint.js";

const day = "2026-12-16";

async function db() {
    const database = await openMemory();
    await seed(database, day);
    return database;
}

describe("overnight sprint", () => {
    it("shows Riley in the TOTM lead-up and keeps the compound list off the client", async () => {
        const database = await db();
        const riley = (await login(database, "riley.chen@demo.coachapp.test", "demo"))!;
        const alex = (await login(database, "alex.mercer@demo.coachapp.test", "demo"))!;
        const coach = (await login(database, "rhys@demo.coachapp.test", "demo"))!;
        const home = await buildClientHome(database, riley.session);
        expect(home.cycle.status?.leadUp).toBe(true);
        expect(home.cycle.status?.phase).toBe("Luteal");
        expect(home.cycle.status?.message).toMatch(/1–2 kg/);
        expect(home.cycle.leadUpDates).toContain("2026-12-15");
        expect(JSON.stringify(home)).not.toMatch(/protocol|Testosterone|HCG|Trenbolone/i);
        await expect(listCompounds(database, alex.session)).rejects.toThrow(Forbidden);
        await expect(listProtocol(database, alex.session, "cli_riley")).rejects.toThrow(Forbidden);
        const own = await exportClient(database, alex.session, "cli_alex");
        expect(own).not.toHaveProperty("protocol");
        expect(JSON.stringify(own)).not.toMatch(/Trenbolone|compounds/);
        const compounds = await listCompounds(database, coach.session);
        expect(compounds.length).toBeGreaterThanOrEqual(30);
        expect(new Set(compounds.map((row) => row.category)).size).toBeGreaterThanOrEqual(4);
        const quinn = await listProtocol(database, coach.session, "cli_quinn");
        expect(quinn.find((row) => row.id === "prot_quinn_1")?.weekly_mg).toBe(300);
    });

    it("sends a meal reminder, suppresses the nudge once the meal is logged, and does not send it twice", async () => {
        const database = await db();
        const coach = (await login(database, "rhys@demo.coachapp.test", "demo"))!;
        await saveMealSchedule(database, coach.session, "cli_riley", { wake: "08:00", sleep: "23:00", count: 4 });
        const first = await runMealReminders(database, day, "12:00");
        const rileyEat = first.sent.filter((item) => item.clientId === "cli_riley" && item.kind === "eat");
        expect(rileyEat.map((item) => item.meal)).toEqual(["Meal 2"]);
        expect(rileyEat[0]?.body).toMatch(/evenly spaced/);
        const again = await runMealReminders(database, day, "12:00");
        expect(again.sent.filter((item) => item.clientId === "cli_riley")).toHaveLength(0);
        expect(again.duplicates).toBeGreaterThan(0);
        const food = await get<{ id: string }>(database, `SELECT id FROM foods LIMIT 1`);
        await run(database, `INSERT INTO food_logs (id, client_id, log_date, meal_name, food_id, amount) VALUES ('flog_test', 'cli_alex', ?, 'Lunch', ?, 100)`, day, food!.id);
        const logged = await runMealReminders(database, day, "12:15");
        expect(logged.sent.some((item) => item.clientId === "cli_riley" && item.kind === "nudge")).toBe(true);
        expect(logged.suppressed.some((item) => item.clientId === "cli_alex" && item.meal === "Meal 2")).toBe(true);
        expect(logged.sent.some((item) => item.clientId === "cli_alex" && item.kind === "nudge")).toBe(false);
    });

    it("keeps a 50-item supplement cupboard and edits the FAQ", async () => {
        const database = await db();
        const coach = (await login(database, "rhys@demo.coachapp.test", "demo"))!;
        const alex = (await login(database, "alex.mercer@demo.coachapp.test", "demo"))!;
        const supplements = await searchSupplements(database, "", "");
        expect(supplements.length).toBeGreaterThanOrEqual(50);
        expect(new Set(supplements.map((row) => row.category)).size).toBe(6);
        expect(supplements.some((row) => row.name === "Creatine monohydrate")).toBe(true);
        await addStackItem(database, coach.session, { clientId: "cli_riley", supplementId: "sup_creatine", amount: "5 g", timing: "Every day", notes: "Already on the stage stack, this just checks the builder." });
        const published = await listFaqs(database, alex.session, "period");
        expect(published.some((row) => row.question.includes("period"))).toBe(true);
        expect(published.every((row) => row.published === 1)).toBe(true);
        await saveFaq(database, coach.session, { category: "Logging", question: "Demo question", answer: "Demo answer", published: false });
        const hidden = await listFaqs(database, alex.session, "Demo question");
        expect(hidden).toHaveLength(0);
        const coachView = await listFaqs(database, coach.session, "Demo question");
        expect(coachView).toHaveLength(1);
        await moveFaq(database, coach.session, coachView[0].id, -1);
        await deleteFaq(database, coach.session, coachView[0].id);
        expect(await listFaqs(database, coach.session, "Demo question")).toHaveLength(0);
    });
});
