import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { Hono } from "hono";

const healthResponseSchema = z
  .object({
    status: z.literal("ok"),
  })
  .openapi("HealthResponse");

const healthRoute = createRoute({
  method: "get",
  path: "/health",
  tags: ["health"],
  responses: {
    200: {
      description: "Backend is healthy",
      content: {
        "application/json": {
          schema: healthResponseSchema,
        },
      },
    },
  },
});

export const openApiConfig = {
  openapi: "3.1.0",
  info: {
    title: "Call Calendar API",
    version: "0.0.0",
  },
  servers: [{ url: "/api" }],
};

export const api = new OpenAPIHono();

api.openapi(healthRoute, (c) => c.json({ status: "ok" }, 200));

api.doc31("/openapi.json", openApiConfig);

export const app = new Hono();

app.route("/api", api);
