import { describe, expect, it } from "vitest";
import { FEEDBACK_SIGN_OFF, composeFeedback } from "@coach/shared";
import { openMemory } from "./sql.js";
import { seed } from "./seed.js";
import { login } from "./store.js";
import { foodByBarcode } from "./store.js";
import { importPack, reminderList, sampleImportPack } from "./round2.js";
import { saveFeedbackDraft, sendStructuredFeedback, checkinDetail } from "./store.js";
import { poseSvg } from "./poses.js";
import { all, run } from "./sql.js";
import { ensureDemoAssets } from "./seed.js";

async function db() {
  const database = await openMemory();
  await seed(database, "2026-12-16");
  return database;
}

const note = {
  praise: "The photos match last week.",
  points: "Keep the steps up on rest days\nSend the form on the morning it is due",
  close: "One tidy week is enough.",
  loom: "https://www.loom.com/share/demo-check-in",
};

describe("feedback", () => {
  it("ends with the fixed sign-off and keeps a draft until it is sent", async () => {
    const text = composeFeedback({ ...note, points: note.points.split("\n") });
    expect(text.endsWith(FEEDBACK_SIGN_OFF)).toBe(true);
    expect(text).toContain("1. Keep the steps up on rest days");
    expect(text).toContain("2. Send the form on the morning it is due");
    expect(text.indexOf("Video:")).toBeLessThan(text.lastIndexOf(FEEDBACK_SIGN_OFF));
    const database = await db();
    const coach = (await login(database, "rhys@demo.coachapp.test", "demo"))!;
    const checkin = await checkinDetail(database, coach.session, "chk_cli_riley_2026-12-13");
    expect(checkin.status).toBe("submitted");
    await saveFeedbackDraft(database, coach.session, checkin.id, note);
    const drafted = await checkinDetail(database, coach.session, checkin.id);
    expect(drafted.status).toBe("submitted");
    expect(drafted.feedback).toBeNull();
    await sendStructuredFeedback(database, coach.session, checkin.id, note);
    const sent = await checkinDetail(database, coach.session, checkin.id);
    expect(sent.status).toBe("reviewed");
    expect(sent.feedback?.endsWith(FEEDBACK_SIGN_OFF)).toBe(true);
    expect(sent.loomUrl).toContain("loom.com");
  });
});

describe("demo photos and reminders", () => {
  it("draws a labelled demo photo and lists who is late", async () => {
    const svg = poseSvg("front", 1);
    expect(svg).toContain("DEMO");
    expect(svg).toContain("not a real person");
    expect(svg).not.toMatch(/<script/i);
    const database = await db();
    const coach = (await login(database, "rhys@demo.coachapp.test", "demo"))!;
    const queue = await reminderList(database, coach.session);
    expect(queue.missed.map((person) => person.name)).toContain("Sam Okonkwo");
    expect(queue.missed.map((person) => person.name)).toContain("Casey Brooks");
    const exercises = await all<{ n: number }>(database, "SELECT COUNT(*) AS n FROM exercises");
    expect(Number(exercises[0].n)).toBeGreaterThan(70);
    const chicken = await foodByBarcode(database, "5000111000023");
    expect(chicken?.name).toBe("Chicken Breast (Raw)");
    await run(database, `DELETE FROM exercises WHERE id = 'ex_goblet'`);
    await run(database, `UPDATE checkin_photos SET svg = '<svg xmlns="http://www.w3.org/2000/svg"></svg>' WHERE id = 'pic_chk_cli_riley_2026-12-13_front'`);
    await run(database, `UPDATE checkin_photos SET image_data = 'data:image/png;base64,abc', svg = '<svg xmlns="http://www.w3.org/2000/svg"></svg>' WHERE id = 'pic_chk_cli_riley_2026-12-13_side'`);
    await ensureDemoAssets(database);
    const restored = await all<{ n: number }>(database, `SELECT COUNT(*) AS n FROM exercises WHERE id = 'ex_goblet'`);
    expect(Number(restored[0].n)).toBe(1);
    const front = await all<{ svg: string }>(database, `SELECT svg FROM checkin_photos WHERE id = 'pic_chk_cli_riley_2026-12-13_front'`);
    expect(front[0].svg).toContain("not a real person");
    const side = await all<{ svg: string; image_data: string }>(database, `SELECT svg, image_data FROM checkin_photos WHERE id = 'pic_chk_cli_riley_2026-12-13_side'`);
    expect(side[0].image_data).toContain("data:image/png");
    expect(side[0].svg).not.toContain("not a real person");
  });
});

describe("sample import", () => {
  it("loads the fake file and refuses a real-looking address", async () => {
    const database = await db();
    const coach = (await login(database, "rhys@demo.coachapp.test", "demo"))!;
    const summary = await importPack(database, coach.session, sampleImportPack());
    expect(summary.clients).toBe(1);
    expect(summary.mealPlans).toBe(1);
    expect(summary.weights).toBe(2);
    const created = await login(database, "pat.demo.import@demo.coachapp.test", "demo");
    expect(created?.session.role).toBe("client");
    await expect(importPack(database, coach.session, {
      clients: [{ name: "Real Person", email: "someone@example.com" }],
    })).rejects.toThrow(/demo\.coachapp\.test/);
  });
});
