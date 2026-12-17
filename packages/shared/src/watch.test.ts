import { describe, expect, it } from "vitest";
import { markerMatches } from "./watch.js";

describe("marker matching", () => {
  it("links haematocrit and blood pressure by the whole name, including the US spelling", () => {
    const watch = "Haematocrit, lipids, blood pressure, oestradiol";
    expect(markerMatches(watch, "Haematocrit")).toBe(true);
    expect(markerMatches(watch, "Hematocrit")).toBe(true);
    expect(markerMatches(watch, "Blood pressure")).toBe(true);
    expect(markerMatches(watch, "E2")).toBe(true);
    expect(markerMatches(watch, "Lipids")).toBe(true);
  });

  it("does not treat a shared prefix as a match", () => {
    expect(markerMatches("Blood pressure", "Blood glucose")).toBe(false);
    expect(markerMatches("Haematocrit", "Haemoglobin")).toBe(false);
    expect(markerMatches("AST/ALT, how the stomach feels", "Blood pressure")).toBe(false);
  });
});
