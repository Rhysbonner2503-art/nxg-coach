import { describe, expect, it } from "vitest";
import { adherencePercent, equivalentAmount, formatRest, lastSetLine, REST_PRESETS, ringFraction } from "./telemetry.js";

describe("telemetry", () => {
  it("fills a ring without going past the goal", () => {
    expect(ringFraction(50, 100)).toBe(0.5);
    expect(ringFraction(140, 100)).toBe(1);
    expect(ringFraction(null, 100)).toBe(0);
    expect(ringFraction(10, 0)).toBe(0);
  });

  it("averages the adherence parts that have a ratio", () => {
    expect(adherencePercent([{ ratio: 1 }, { ratio: 0.5 }, { ratio: null }])).toBe(75);
    expect(adherencePercent([{ ratio: null }])).toBeNull();
  });

  it("formats the rest clock and the previous set", () => {
    expect(REST_PRESETS).toEqual([60, 90, 120, 180]);
    expect(formatRest(90)).toBe("1:30");
    expect(formatRest(0)).toBe("0:00");
    expect(lastSetLine(82.5, 8)).toBe("82.5 kg × 8");
    expect(lastSetLine(null, null)).toBe("No earlier set");
  });

  it("swaps a food at the same calories", () => {
    expect(equivalentAmount(250, 130, 100)).toBe(192.3);
    expect(equivalentAmount(0, 130, 100)).toBeNull();
  });
});
