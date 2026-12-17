import { describe, expect, it } from "vitest";
import { Forbidden } from "@coach/shared";
import { all, openMemory } from "./sql.js";
import { seed } from "./seed.js";
import { buildClientHome, clientHeader, deleteAccount, exportClient, foodByBarcode, getPlan, listClientLinks, listFoods, listProtocol, login, metricSeries, signupClient, } from "./store.js";
const day = "2026-12-16";
async function db() {
    const database = await openMemory();
    await seed(database, day);
    return database;
}
describe("food library", () => {
    it("loads the checked foods once each, with the standing chicken and whey values", async () => {
        const database = await db();
        const foods = await listFoods(database);
        expect(foods).toHaveLength(162);
        expect(new Set(foods.map((food) => food.name)).size).toBe(162);
        const chicken = foods.find((food) => food.name === "Chicken Breast (Raw)");
        expect(chicken).toMatchObject({ protein_g: 24, carbs_g: 0, fat_g: 1.1, state: "raw", basis_qty: 100, canonicalKcal: 106 });
        const whey = foods.find((food) => food.name === "Whey Isolate");
        expect(whey).toMatchObject({ protein_g: 88, carbs_g: 2.5, fibre_g: 0, labelDrift: 364 });
        expect(whey?.canonicalKcal).toBe(364);
        expect(foods.find((food) => food.name === "Oats")?.state).toBe("dry");
        expect(foods.find((food) => food.name === "Pasta")?.state).toBe("dry");
        expect(foods.find((food) => food.name === "Jasmine Rice (dry)")?.state).toBe("dry");
        expect((await foodByBarcode(database, "5000111000023"))?.name).toBe("Chicken Breast (Raw)");
    });
});
describe("macro checker against stored plans", () => {
    it("passes the physique plan and flags the stale copy", async () => {
        const database = await db();
        const coach = await login(database, "rhys@demo.coachapp.test", "demo");
        expect(coach).not.toBeNull();
        const good = await getPlan(database, coach!.session, "plan_cut");
        const stale = await getPlan(database, coach!.session, "plan_stale");
        expect(good.check.ok).toBe(true);
        expect(good.check.totalsOk).toBe(true);
        expect(good.check.weighingOk).toBe(true);
        expect(stale.check.totalsOk).toBe(false);
        expect(stale.check.weighingOk).toBe(false);
        expect(stale.check.ok).toBe(false);
        const columns = await all<{ column_name: string }>(database, `SELECT column_name FROM information_schema.columns WHERE table_name = 'meal_foods'`);
        expect(columns.map((column) => column.column_name).sort()).toEqual(["amount", "food_id", "id", "meal_id", "sort"]);
    });
    it("points every plan at the same chicken row", async () => {
        const database = await db();
        const rows = await all<{ plan_id: string; food_id: string }>(database, `SELECT p.id AS plan_id, mf.food_id
       FROM nutrition_plans p
       JOIN plan_days d ON d.plan_id = p.id
       JOIN meals m ON m.day_id = d.id
       JOIN meal_foods mf ON mf.meal_id = m.id
       JOIN foods f ON f.id = mf.food_id
       WHERE f.name = 'Chicken Breast (Raw)' AND p.id IN ('plan_cli_alex', 'plan_cli_quinn', 'plan_cut')`);
        const ids = new Set(rows.map((row) => row.food_id));
        expect(ids.size).toBe(1);
        expect([...new Set(rows.map((row) => row.plan_id))].sort()).toEqual(["plan_cli_alex", "plan_cli_quinn", "plan_cut"]);
        expect(rows.length).toBeGreaterThan(3);
    });
});
describe("privacy", () => {
    it("hides protocols from clients, including their own export and home screen", async () => {
        const database = await db();
        const alex = (await login(database, "alex.mercer@demo.coachapp.test", "demo"))!;
        const coach = (await login(database, "rhys@demo.coachapp.test", "demo"))!;
        await expect(listProtocol(database, alex.session, "cli_quinn")).rejects.toThrow(Forbidden);
        await expect(listProtocol(database, alex.session, "cli_alex")).rejects.toThrow(Forbidden);
        const own = await exportClient(database, alex.session, "cli_alex");
        expect(own).not.toHaveProperty("protocol");
        expect(JSON.stringify(await buildClientHome(database, alex.session))).not.toMatch(/protocol|Testosterone|HCG/i);
        const coachExport = await exportClient(database, coach.session, "cli_quinn");
        expect(coachExport).toHaveProperty("protocol");
        const protocol = coachExport.protocol as {
            compound: string;
        }[];
        expect(protocol.map((row) => row.compound)).toContain("Testosterone enanthate");
        await expect(metricSeries(database, alex.session, "cli_quinn", "weight")).rejects.toThrow(Forbidden);
        const links = await listClientLinks(database, coach.session);
        expect(links.find((person) => person.id === "cli_riley")).toEqual({ id: "cli_riley", name: "Riley Chen" });
        expect(links[0]).not.toHaveProperty("spark");
        const header = await clientHeader(database, coach.session, "cli_riley");
        expect(header.name).toBe("Riley Chen");
        expect(await listProtocol(database, coach.session, "cli_riley")).toEqual([]);
    });
    it("requires consent and can delete an account", async () => {
        const database = await db();
        await expect(signupClient(database, { name: "Pat Demo", email: "pat@demo.coachapp.test", password: "demo", consent: false })).rejects.toThrow(/Consent/);
        const created = await signupClient(database, { name: "Pat Demo", email: "pat@demo.coachapp.test", password: "demo-pass-1", consent: true });
        expect(created?.session.role).toBe("client");
        const alex = (await login(database, "alex.mercer@demo.coachapp.test", "demo"))!;
        await deleteAccount(database, alex.session);
        expect(await login(database, "alex.mercer@demo.coachapp.test", "demo")).toBeNull();
        expect(await login(database, "quinn.adeyemi@demo.coachapp.test", "demo")).not.toBeNull();
    });
});
