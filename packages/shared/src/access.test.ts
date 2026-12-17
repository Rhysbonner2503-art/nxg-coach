import { describe, expect, it } from "vitest";
import { Forbidden, assertCoach, canMutate, canReadClient, canReadProtocol, type Actor } from "./access.js";

const coach: Actor = { id: "usr_coach", role: "coach", clientId: null, viewOnly: false };
const alex: Actor = { id: "cli_alex", role: "client", clientId: "cli_alex", viewOnly: false };
const viewingAlex: Actor = { id: "cli_alex", role: "client", clientId: "cli_alex", viewOnly: true };

describe("access", () => {
  it("lets a client read only their own data", () => {
    expect(canReadClient(alex, "cli_alex")).toBe(true);
    expect(canReadClient(alex, "cli_quinn")).toBe(false);
    expect(canReadClient(coach, "cli_quinn")).toBe(true);
  });

  it("keeps protocols private to the coach, including during view-as", () => {
    expect(canReadProtocol(coach)).toBe(true);
    expect(canReadProtocol(alex)).toBe(false);
    expect(canReadProtocol(viewingAlex)).toBe(false);
    expect(() => assertCoach(alex)).toThrow(Forbidden);
    expect(() => assertCoach(viewingAlex)).toThrow(Forbidden);
  });

  it("blocks writes while the coach is viewing as the client", () => {
    expect(canMutate(alex)).toBe(true);
    expect(canMutate(coach)).toBe(true);
    expect(canMutate(viewingAlex)).toBe(false);
  });
});
