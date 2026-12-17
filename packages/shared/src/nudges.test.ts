import { describe, expect, it } from "vitest";
import { cronHttpStatus, habitQuiet, inQuietHours, planNudges, type PillarSnapshot } from "./nudges.js";

function row(partial: Partial<PillarSnapshot> & Pick<PillarSnapshot, "pillar">): PillarSnapshot {
  return { rolling: 0, metToday: false, applicable: true, ...partial };
}

const solid = (pillar: PillarSnapshot["pillar"]): PillarSnapshot => row({ pillar, rolling: 1, metToday: true });

describe("adaptive nudges", () => {
  it("stays quiet when every pillar is consistent", () => {
    const plan = planNudges({
      clock: "12:30",
      pillars: ["checkin", "meals", "water", "training", "supplements"].map(solid),
    });
    expect(plan.mode).toBe("quiet");
    expect(plan.reason).toContain("no nudges needed");
    expect(plan.sends).toEqual([]);
  });

  it("nudges meals only when water and training are already logged", () => {
    const plan = planNudges({
      clock: "12:30",
      pillars: [
        solid("checkin"),
        row({ pillar: "meals", rolling: 0.2 }),
        solid("water"),
        solid("training"),
        solid("supplements"),
      ],
    });
    expect(plan.headline).toBe("Meals nudge only");
    expect(plan.open).toEqual(["meals"]);
    expect(plan.sends).toEqual(["meals"]);
    expect(plan.reason).toContain("You've not been logging your meals");
  });

  it("nudges water only once meals and training are in", () => {
    const plan = planNudges({
      clock: "12:30",
      pillars: [
        solid("checkin"),
        solid("meals"),
        row({ pillar: "water", rolling: 0.1 }),
        solid("training"),
        solid("supplements"),
      ],
    });
    expect(plan.open).toEqual(["water"]);
    expect(plan.reason).toContain("Haven't logged your water yet today");
  });

  it("holds water until midday and stays inside the daily cap", () => {
    const early = planNudges({
      clock: "09:30",
      pillars: [solid("checkin"), solid("meals"), row({ pillar: "water" }), solid("training"), solid("supplements")],
    });
    expect(early.sends).toEqual([]);
    const crowded = planNudges({
      clock: "12:30",
      pillars: ["checkin", "meals", "water", "training", "supplements"].map((pillar) => row({ pillar })),
    });
    expect(crowded.sends).toEqual(["checkin", "meals"]);
    expect(crowded.open).toHaveLength(5);
  });

  it("does not repeat a pillar, and stops after two sends", () => {
    const once = planNudges({
      clock: "12:30",
      sentToday: ["meals"],
      pillars: [solid("checkin"), row({ pillar: "meals" }), row({ pillar: "water" }), solid("training"), solid("supplements")],
    });
    expect(once.sends).toEqual(["water"]);
    const full = planNudges({
      clock: "12:30",
      sentToday: ["meals", "water"],
      pillars: [solid("checkin"), row({ pillar: "meals" }), row({ pillar: "water" }), row({ pillar: "training" }), solid("supplements")],
    });
    expect(full.sends).toEqual([]);
  });

  it("respects bedtime and a coach pause", () => {
    expect(inQuietHours("23:10", "08:00", "23:00")).toBe(true);
    expect(inQuietHours("12:30", "08:00", "23:00")).toBe(false);
    const night = planNudges({
      clock: "23:10",
      pillars: [solid("checkin"), row({ pillar: "meals" }), solid("water"), solid("training"), solid("supplements")],
    });
    expect(night.mode).toBe("held");
    expect(night.sends).toEqual([]);
    const paused = planNudges({
      clock: "12:30",
      paused: true,
      pillars: [row({ pillar: "meals" })],
    });
    expect(paused.mode).toBe("paused");
    expect(habitQuiet(row({ pillar: "meals", rolling: 0.8 }))).toBe(true);
    expect(habitQuiet(row({ pillar: "training", applicable: false, rolling: 0 }))).toBe(true);
  });

  it("returns 401 without the cron secret", () => {
    expect(cronHttpStatus(null, undefined)).toBe(401);
    expect(cronHttpStatus("Bearer wrong", "local-cron-secret")).toBe(401);
    expect(cronHttpStatus("Bearer local-cron-secret", "local-cron-secret")).toBe(200);
    expect(cronHttpStatus("Bearer local-cron-secret", "  ")).toBe(401);
  });
});
