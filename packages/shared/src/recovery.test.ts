import { describe, expect, it } from "vitest";
import { mergeWearables, ouraAuthorizeUrl, ouraMode, parseOuraDay } from "./recovery.js";

describe("oura and apple health", () => {
  it("prefers Oura for sleep, HRV and steps, and does not add the two step counts", () => {
    const day = mergeWearables(
      { readiness: 84, sleepScore: 88, sleepHours: 7.6, hrvMs: 52, restingHr: 51, steps: 9100, tempDeviation: 0.1 },
      { sleepHours: 6.2, restingHr: 60, steps: 12000 },
    );
    expect(day.steps).toBe(9100);
    expect(day.sleepHours).toBe(7.6);
    expect(day.hrvMs).toBe(52);
    expect(day.readiness).toBe(84);
    expect(day.restingHr).toBe(51);
    expect(day.stepsSource).toBe("oura");
    expect(day.sleepSource).toBe("oura");
  });

  it("falls back to Apple Health when Oura has no sleep or steps", () => {
    const day = mergeWearables({ readiness: 70, hrvMs: 40 }, { sleepHours: 8, steps: 7000, restingHr: 58 }, "health-connect");
    expect(day.sleepHours).toBe(8);
    expect(day.steps).toBe(7000);
    expect(day.restingHr).toBe(58);
    expect(day.hrvMs).toBe(40);
    expect(day.stepsSource).toBe("health-connect");
    expect(day.sleepSource).toBe("health-connect");
  });

  it("stays in the sample adapter until both Oura keys are set", () => {
    expect(ouraMode({})).toBe("mock");
    expect(ouraMode({ OURA_CLIENT_ID: "id" })).toBe("mock");
    expect(ouraMode({ OURA_CLIENT_ID: "id", OURA_CLIENT_SECRET: "secret" })).toBe("live");
    expect(ouraAuthorizeUrl({}, "http://localhost/callback", "state")).toBeNull();
    const url = ouraAuthorizeUrl({ OURA_CLIENT_ID: "abc", OURA_CLIENT_SECRET: "secret" }, "http://localhost/callback", "state-1");
    expect(url).toContain("cloud.ouraring.com/oauth/authorize");
    expect(url).toContain("client_id=abc");
    expect(parseOuraDay({ sleepSeconds: 27000, readiness: 80, steps: 1000 }).sleepHours).toBe(7.5);
  });
});
