import { describe, expect, it } from "vitest";
import { openMemory } from "./sql.js";
import { seed } from "./seed.js";
import { login } from "./store.js";
import { adaptiveBoard, runAdaptiveNudges, setAdaptivePaused } from "./nudges.js";
import { hydrationFor, setWaterTotal } from "./phase2.js";

describe("adaptive nudges", () => {
  it("keeps Alex quiet, nudges Taylor's meals only, and nudges Quinn's water only", async () => {
    const db = await openMemory();
    await seed(db, "2026-12-16");
    const board = await adaptiveBoard(db, "2026-12-16", "12:30");
    const alex = board.find((row) => row.id === "cli_alex");
    const taylor = board.find((row) => row.id === "cli_taylor");
    const quinn = board.find((row) => row.id === "cli_quinn");
    expect(alex?.mode).toBe("quiet");
    expect(alex?.sends).toEqual([]);
    expect(taylor?.open).toEqual(["meals"]);
    expect(taylor?.sends).toEqual(["meals"]);
    expect(taylor?.reason).toContain("logging your meals");
    expect(quinn?.open).toEqual(["water"]);
    expect(quinn?.sends).toEqual(["water"]);
    expect(quinn?.reason).toContain("logged your water");
    const first = await runAdaptiveNudges(db, "2026-12-16", "12:30");
    expect(first.sent.some((item) => item.clientId === "cli_alex")).toBe(false);
    expect(first.sent.filter((item) => item.clientId === "cli_taylor").map((item) => item.pillar)).toEqual(["meals"]);
    expect(first.sent.filter((item) => item.clientId === "cli_quinn").map((item) => item.pillar)).toEqual(["water"]);
    const second = await runAdaptiveNudges(db, "2026-12-16", "12:30");
    expect(second.sent.filter((item) => item.clientId === "cli_taylor" || item.clientId === "cli_quinn")).toEqual([]);
    expect(second.duplicates.some((item) => item.clientId === "cli_taylor" && item.pillar === "meals")).toBe(true);
    const coach = (await login(db, "rhys@demo.coachapp.test", "demo"))!;
    await setAdaptivePaused(db, coach.session, "cli_taylor", true);
    const paused = await adaptiveBoard(db, "2026-12-16", "12:30");
    expect(paused.find((row) => row.id === "cli_taylor")?.mode).toBe("paused");
  });

  it("writes a typed daily water number back into the drink log", async () => {
    const db = await openMemory();
    await seed(db, "2026-12-16");
    const before = await hydrationFor(db, "cli_alex", "2026-12-16", "09:00");
    const after = await setWaterTotal(db, "cli_alex", "2026-12-16", before.ml + 250);
    expect(after.ml).toBe(before.ml + 250);
    const home = await hydrationFor(db, "cli_alex", "2026-12-16", "09:00");
    expect(home.ml).toBe(before.ml + 250);
  });
});
