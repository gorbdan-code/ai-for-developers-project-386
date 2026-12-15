import { describe, expect, it } from "vitest";
import { app } from "./app.ts";

describe("backend app", () => {
  it("responds to GET /api/health with status ok", async () => {
    const response = await app.request("/api/health");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("publishes the health route in the OpenAPI document", async () => {
    const response = await app.request("/api/openapi.json");

    expect(response.status).toBe(200);
    const document = (await response.json()) as {
      openapi: string;
      servers: Array<{ url: string }>;
      paths: Record<string, { get?: { responses: Record<string, unknown> } }>;
    };

    expect(document.openapi).toBe("3.1.0");
    expect(document.servers).toEqual([{ url: "/api" }]);
    expect(document.paths["/health"]?.get?.responses["200"]).toBeDefined();
  });
});
