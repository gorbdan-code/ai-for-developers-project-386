import { readFile, realpath, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { Hono, type Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { z } from "zod";
import { CallCalendar, type DomainResult } from "./calendar.ts";
import type { ApiError, ErrorCode, ErrorDetail } from "./generated/zod/schemas.gen.ts";
import {
  createMeetingBodySchema,
  createMeetingTypeBodySchema,
  listFreeSlotsBodySchema,
  validateBody,
} from "./validation.ts";

const ERROR_MESSAGES: Record<ErrorCode, string> = {
  validation_error: "Запрос не прошёл проверку",
  meeting_type_not_found: "Тип встречи не найден",
  meeting_type_already_exists: "Тип встречи уже существует",
  slot_not_on_grid: "Начало слота должно быть кратно 15 минутам",
  slot_outside_schedule: "Слот не помещается в расписание",
  slot_in_past: "Слот уже начался",
  slot_outside_window: "Слот вне окна записи",
  slot_taken: "Слот уже занят",
  not_found: "Маршрут не найден",
  internal_error: "Внутренняя ошибка сервера",
};

function errorBody(code: ErrorCode, details?: ErrorDetail[]): ApiError {
  const body: ApiError = { code, message: ERROR_MESSAGES[code] };
  if (details !== undefined) body.details = details;
  return body;
}

function validationFailure(c: Context, details?: ErrorDetail[]) {
  return c.json(errorBody("validation_error", details), 400);
}

type JsonObjectResult = { ok: true; value: Record<string, unknown> } | { ok: false };

function isApplicationJson(header: string | undefined): boolean {
  if (header === undefined) return false;
  const mediaType = header.split(";", 1)[0]?.trim().toLowerCase();
  return mediaType === "application/json";
}

async function readJsonObject(c: Context): Promise<JsonObjectResult> {
  if (!isApplicationJson(c.req.header("content-type"))) return { ok: false };
  const text = await c.req.text();
  if (text.length === 0) return { ok: false };

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false };
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false };
  }
  return { ok: true, value: parsed as Record<string, unknown> };
}

function jsonRoute<TInput, TOutput>(
  schema: z.ZodType<TInput>,
  handle: (input: TInput) => DomainResult<TOutput>,
) {
  return async (c: Context) => {
    const body = await readJsonObject(c);
    if (!body.ok) return validationFailure(c);
    const parsed = validateBody(schema, body.value);
    if (!parsed.ok) return validationFailure(c, parsed.details);
    const result = handle(parsed.value);
    if (!result.ok) return c.json(errorBody(result.error), 400);
    return c.json(result.value, 200);
  };
}

export interface AppOptions {
  now?: () => Date;
}

function createApi(options: AppOptions = {}): Hono {
  const calendar = new CallCalendar({ now: options.now });
  const api = new Hono();

  api.get("/meeting-types", (c) => c.json(calendar.listMeetingTypes(), 200));

  api.post(
    "/owner/meeting-types",
    jsonRoute(createMeetingTypeBodySchema, (input) => calendar.createMeetingType(input)),
  );

  api.get("/owner/meetings", (c) => c.json(calendar.listUpcomingMeetings(), 200));

  api.get("/days", (c) => c.json(calendar.listBookingDays(), 200));

  api.post(
    "/slots",
    jsonRoute(listFreeSlotsBodySchema, (input) => calendar.listFreeSlots(input)),
  );

  api.post(
    "/meetings",
    jsonRoute(createMeetingBodySchema, (input) => calendar.createMeeting(input)),
  );

  api.get("/health", (c) => c.json({ status: "ok" }, 200));

  return api;
}

function isApiPath(path: string): boolean {
  return path === "/api" || path.startsWith("/api/");
}

const STATIC_CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

async function resolveStaticFile(rootDir: string, requestPath: string): Promise<string | null> {
  let relativePath: string;
  try {
    relativePath = decodeURIComponent(requestPath).replace(/^\/+/, "");
  } catch {
    return null;
  }
  const candidate = resolve(rootDir, relativePath);
  const realRoot = await realpath(rootDir);
  const inside = candidate === rootDir || candidate.startsWith(`${rootDir}${sep}`);
  if (inside) {
    try {
      const realCandidate = await realpath(candidate);
      if (
        (realCandidate === realRoot || realCandidate.startsWith(`${realRoot}${sep}`)) &&
        (await stat(realCandidate)).isFile()
      ) {
        return realCandidate;
      }
    } catch {
      // Missing or unreadable file falls back to index.html.
    }
  }
  return resolve(realRoot, "index.html");
}

async function serveStatic(c: Context, distDir: string): Promise<Response | null> {
  if (c.req.method !== "GET" && c.req.method !== "HEAD") return null;
  const rootDir = resolve(distDir);
  const filePath = await resolveStaticFile(rootDir, c.req.path);
  if (filePath === null) return c.text("Bad Request", 400);
  let body: Buffer;
  try {
    body = await readFile(filePath);
  } catch {
    return c.text("404 Not Found", 404);
  }
  const contentType = STATIC_CONTENT_TYPES[extname(filePath)] ?? "application/octet-stream";
  return new Response(c.req.method === "HEAD" ? null : new Uint8Array(body), {
    status: 200,
    headers: { "content-type": contentType },
  });
}

export function createApp(options: AppOptions = {}): Hono {
  const app = new Hono();
  app.notFound(async (c) => {
    if (isApiPath(c.req.path)) return c.json(errorBody("not_found"), 404);
    const frontendDistDir = process.env.FRONTEND_DIST_DIR;
    if (frontendDistDir !== undefined && frontendDistDir.length > 0) {
      const response = await serveStatic(c, frontendDistDir);
      if (response !== null) return response;
    }
    return c.text("404 Not Found", 404);
  });
  app.onError((error, c) => {
    if (!isApiPath(c.req.path)) {
      if (error instanceof HTTPException) {
        const response = error.getResponse();
        return c.newResponse(response.body, response);
      }
      console.error(error);
      return c.text("Internal Server Error", 500);
    }
    return c.json(errorBody("internal_error"), 500);
  });
  app.route("/api", createApi(options));
  return app;
}
