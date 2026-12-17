import { describe, expect, it } from "vitest";
import { resolveApiOrigin } from "./origin.js";

describe("phone API origin", () => {
  it("stays on the page origin when no API url is configured", () => {
    expect(resolveApiOrigin(undefined, "http://localhost:8081")).toBe("http://localhost:8081");
    expect(resolveApiOrigin("", "https://coach.example")).toBe("https://coach.example");
    expect(resolveApiOrigin("   ", "http://127.0.0.1:4173")).toBe("http://127.0.0.1:4173");
    expect(resolveApiOrigin(undefined, null)).toBe("");
  });

  it("uses an explicit API url and drops a trailing slash", () => {
    expect(resolveApiOrigin("https://api.example/", "http://localhost:8081")).toBe("https://api.example");
  });
});
