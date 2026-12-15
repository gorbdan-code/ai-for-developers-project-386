import { describe, expect, it } from "vitest";
import { app } from "./app.ts";

describe("backend app", () => {
  it("responds to GET /api/health with status ok", async () => {
    const response = await app.request("/api/health");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({ status: "ok" });
  });
});
