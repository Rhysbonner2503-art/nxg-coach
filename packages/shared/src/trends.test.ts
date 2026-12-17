import { describe, expect, it } from "vitest";
import { addDays, isoDate, mondayOf, weekdayMon0 } from "./dates.js";
import { engagementScore, riskFlags } from "./engagement.js";
import { windowStats } from "./trends.js";

describe("dates", () => {
  it("treats 16 Dec 2026 as a Wednesday and starts the week on Monday", () => {
    expect(weekdayMon0("2026-12-16")).toBe(2);
    expect(mondayOf("2026-12-16")).toBe("2026-12-14");
    expect(addDays("2026-12-16", -3)).toBe("2026-12-13");
  });

  it("formats a London calendar day without shifting the date", () => {
    const formatted = isoDate(new Date("2026-12-16T23:30:00Z"));
    expect(formatted).toBe("2026-12-16");
  });
});

describe("7-day weight window", () => {
  const today = "2026-12-16";
  const points = Array.from({ length: 14 }, (_, index) => {
    const date = addDays(today, -(13 - index));
    return { date, value: 80 + index * 0.1 };
  });

  it("averages the last 7 days and compares them with the 7 before", () => {
    const stats = windowStats(points, today, 7);
    const last7 = [80.7, 80.8, 80.9, 81.0, 81.1, 81.2, 81.3];
    const prior7 = [80.0, 80.1, 80.2, 80.3, 80.4, 80.5, 80.6];
    const avg = last7.reduce((a, b) => a + b, 0) / 7;
    const prior = prior7.reduce((a, b) => a + b, 0) / 7;
    expect(stats.avg).toBeCloseTo(avg, 5);
    expect(stats.priorAvg).toBeCloseTo(prior, 5);
    expect(stats.delta).toBeCloseTo(avg - prior, 5);
    expect(stats.high).toBeCloseTo(81.3, 5);
    expect(stats.low).toBeCloseTo(80.7, 5);
    expect(stats.latest).toBeCloseTo(81.3, 5);
  });
});

describe("engagement and risk", () => {
  it("renormalises when a part has nothing to score", () => {
    const result = engagementScore({
      checkinsDue: 4,
      checkinsOnTime: 4,
      workoutsPlanned: 0,
      workoutsLogged: 0,
      days: 0,
      daysFoodLogged: 0,
      daysStepsLogged: 0,
      daysWeightLogged: 0,
      clientMessages: 0,
      appOpens: 0,
    });
    expect(result.score).toBe(100);
    expect(result.band).toBe("good");
  });

  it("scores a mixed month into the watch band", () => {
    const result = engagementScore({
      checkinsDue: 4,
      checkinsOnTime: 3,
      workoutsPlanned: 16,
      workoutsLogged: 12,
      days: 28,
      daysFoodLogged: 20,
      daysStepsLogged: 18,
      daysWeightLogged: 16,
      clientMessages: 2,
      appOpens: 18,
    });
    expect(result.score).toBeGreaterThanOrEqual(60);
    expect(result.score).toBeLessThan(80);
    expect(result.band).toBe("watch");
  });

  it("raises missed, silent and weight flags", () => {
    const flags = riskFlags({
      missedStreak: 2,
      silentDays: 16,
      engagementBand: "behind",
      daysSinceWeight: 8,
    });
    expect(flags.map((flag) => flag.id)).toEqual(["missed", "silent", "engagement", "weight"]);
  });
});
