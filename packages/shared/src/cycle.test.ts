import { describe, expect, it } from "vitest";
import { PHASE_GUIDES, TOTM_MESSAGE, cycleStatus, leadUpOn } from "./cycle.js";

const riley = { optedIn: true, lastStart: "2026-11-23", cycleLength: 28, periodLength: 5 };

describe("cycle phase and TOTM lead-up", () => {
  it("puts a 28-day cycle on 16 December in the late luteal lead-up", () => {
    const status = cycleStatus({ ...riley, today: "2026-12-16" });
    expect(status?.phase).toBe("Luteal");
    expect(status?.cycleDay).toBe(24);
    expect(status?.daysUntilPeriod).toBe(5);
    expect(status?.leadUp).toBe(true);
    expect(status?.message).toBe(TOTM_MESSAGE);
    expect(status?.nextStart).toBe("2026-12-21");
  });

  it("names the other three phases and stays quiet outside the lead-up", () => {
    expect(cycleStatus({ ...riley, today: "2026-11-25" })?.phase).toBe("Menstrual");
    expect(cycleStatus({ ...riley, today: "2026-12-02" })?.phase).toBe("Follicular");
    expect(cycleStatus({ ...riley, today: "2026-12-06" })?.phase).toBe("Ovulation");
    expect(cycleStatus({ ...riley, today: "2026-12-10" })?.leadUp).toBe(false);
    expect(cycleStatus({ ...riley, today: "2026-12-18" })?.leadUp).toBe(true);
    expect(cycleStatus({ ...riley, today: "2026-12-19" })?.leadUp).toBe(false);
  });

  it("covers energy, training, hunger, recovery and the scale for every phase", () => {
    expect(PHASE_GUIDES.map((guide) => guide.phase)).toEqual(["Menstrual", "Follicular", "Ovulation", "Luteal"]);
    for (const guide of PHASE_GUIDES) {
      expect(guide.energy.length).toBeGreaterThan(20);
      expect(guide.training.length).toBeGreaterThan(20);
      expect(guide.hunger.length).toBeGreaterThan(20);
      expect(guide.recovery.length).toBeGreaterThan(20);
      expect(guide.scale.length).toBeGreaterThan(20);
    }
  });

  it("stays off until someone opts in", () => {
    expect(cycleStatus({ ...riley, today: "2026-12-16", optedIn: false })).toBeNull();
    expect(leadUpOn("2026-12-16", riley)).toBe(true);
    expect(leadUpOn("2026-12-16", { ...riley, optedIn: false })).toBe(false);
  });
});
