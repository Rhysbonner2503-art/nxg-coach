import { describe, expect, it } from "vitest";
import { openMemory } from "./sql.js";
import { seed } from "./seed.js";
import { login } from "./store.js";
import { clientSupplements } from "./store.js";
import { hydrationFor, listKnowledge, logDrink, saveHydrationPrefs, undoDrink } from "./phase2.js";

describe("phase 2", () => {
  it("counts a coffee toward Riley's water target, then drops it when the toggle is off, and keeps the gut drink on the stack", async () => {
    const db = await openMemory();
    await seed(db, "2026-12-16");
    const riley = (await login(db, "riley.chen@demo.coachapp.test", "demo"))!;
    const before = await hydrationFor(db, "cli_riley", "2026-12-16", "09:00");
    expect(before.targetMl).toBe(4000);
    expect(before.countFluids).toBe(true);
    expect(before.caffeineMg).toBeGreaterThan(0);
    expect(before.cutoff).toBe("16:00");
    const logged = await logDrink(db, riley.session, { kind: "juice" }, "2026-12-16");
    expect("error" in logged).toBe(false);
    if (!("error" in logged)) expect(logged.ml).toBe(before.ml + 330);
    const undone = await undoDrink(db, riley.session, "2026-12-16");
    expect(undone.ml).toBe(before.ml);
    const coach = (await login(db, "rhys@demo.coachapp.test", "demo"))!;
    await saveHydrationPrefs(db, coach.session, "cli_riley", { litres: 4, countFluids: false });
    const waterOnly = await hydrationFor(db, "cli_riley", "2026-12-16", "09:00");
    expect(waterOnly.ml).toBe(750);
    expect(waterOnly.caffeineMg).toBe(before.caffeineMg);
    const stack = await clientSupplements(db, riley.session);
    expect(stack?.items.some((item) => item.name === "Gut Health and Hydration Drink")).toBe(true);
    const gut = stack?.items.find((item) => item.name === "Gut Health and Hydration Drink");
    expect(gut?.timing).toBe("First thing in the morning on waking");
    const articles = await listKnowledge(db, "bristol");
    expect(articles.some((row) => row.guide === "Gut Health, Sleep & Biofeedback")).toBe(true);
    const foods = await listKnowledge(db, "", "What Foods Do");
    expect(foods.filter((row) => ["Sweet potatoes", "Chicken", "Dark chocolate", "Goat's cheese and feta"].includes(row.title)).length).toBe(4);
    const sources = await listKnowledge(db, "sourdough", "Approved Food Sources");
    expect(sources.length).toBeGreaterThan(0);
  });
});
