import { describe, expect, it } from "vitest";
import { DRINK_PRESETS, WATER_PRESETS, adherence, averageCaffeine, caffeineCutoff, caffeineNote, countsTowardWater, hydrationTotals, pastCutoff } from "./hydration.js";

describe("hydration", () => {
  it("uses the named presets and even water steps", () => {
    expect(DRINK_PRESETS.map((item) => [item.label, item.ml, item.caffeineMg])).toEqual([
      ["1 coffee", 250, 95],
      ["1 tea", 250, 45],
      ["1 sugar-free can of juice", 330, 0],
    ]);
    expect(WATER_PRESETS.map((item) => item.label)).toEqual(["250ml", "500ml", "750ml", "1L", "1.5L", "2L"]);
  });

  it("counts tea and coffee toward the target only while the toggle is on", () => {
    const logs = [
      { kind: "coffee", ml: 250, caffeineMg: 95 },
      { kind: "water", ml: 500, caffeineMg: 0 },
      { kind: "juice", ml: 330, caffeineMg: 0 },
    ];
    expect(hydrationTotals(logs, true)).toEqual({ ml: 1080, caffeineMg: 95 });
    expect(hydrationTotals(logs, false)).toEqual({ ml: 500, caffeineMg: 95 });
    expect(countsTowardWater("tea", false)).toBe(false);
    expect(adherence(2000, 4000)).toBe(0.5);
  });

  it("puts the caffeine cut-off seven hours before bed", () => {
    expect(caffeineCutoff("23:00")).toBe("16:00");
    expect(pastCutoff("16:05", "16:00")).toBe(true);
    expect(pastCutoff("15:59", "16:00")).toBe(false);
    expect(caffeineNote("16:00", true)).toMatch(/7 hours before bed/);
    expect(averageCaffeine([95, 45, 0])).toBe(47);
  });
});
