import { Hono } from "hono";

export const api = new Hono();

api.get("/health", (c) => c.json({ status: "ok" }, 200));

export const app = new Hono();

app.route("/api", api);
