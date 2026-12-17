import { describe, expect, it } from "vitest";
import { formatLong, formatPretty, formatStamp, ordinal } from "./dates.js";

describe("UK dates", () => {
  it("uses ordinals instead of an ISO day", () => {
    expect(ordinal(1)).toBe("1st");
    expect(ordinal(2)).toBe("2nd");
    expect(ordinal(3)).toBe("3rd");
    expect(ordinal(11)).toBe("11th");
    expect(ordinal(22)).toBe("22nd");
    expect(formatPretty("2026-10-22")).toBe("22nd October");
    expect(formatLong("2026-10-22")).toBe("22nd October 2026");
    expect(formatPretty("2026-12-16")).toBe("16th December");
    expect(formatStamp("2026-12-16T11:40:00")).toBe("16th December 2026, 11:40");
  });
});
