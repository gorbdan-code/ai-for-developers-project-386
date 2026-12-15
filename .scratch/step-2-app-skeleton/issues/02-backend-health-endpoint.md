# 02: Бэкенд отвечает на health-эндпоинт

**What to build:** Разработчик запускает бэкенд одной командой на хосте и видит, что он отвечает: health-эндпоинт возвращает фиксированный JSON, а API описывается OpenAPI-документом, построенным из тех же zod-схем, что валидируют запросы. Хранилище — заглушка в памяти, приложение поднимается без базы данных. Сломанное приложение роняет прогон тестов. Решения и ограничения — в спеке шага (`.scratch/step-2-app-skeleton/spec.md`), разделы «Implementation Decisions» и «Testing Decisions». Имплементор не коммитит и не пушит.

**Blocked by:** 01: Среда разработки в контейнере.

**Status:** resolved

- [x] Health-эндпоинт отвечает 200 и `{ status: "ok" }` по опубликованному на хост порту
- [x] Эндпоинт отдаёт OpenAPI-документ; маршрут health присутствует в документе
- [x] Бизнес-эндпоинтов нет; хранилище — заглушка в памяти
- [x] Smoke-тест поднимает приложение в процессе теста через его обработчик запросов и проверяет статус и тело health-эндпоинта
- [x] Тесты детерминированы, не ходят в сеть и не поднимают dev-серверы
- [x] Линтер, форматтер и `tsc --noEmit` со `strict` для пакета завершаются с ненулевым кодом при нарушении

## Comments

Ветка `ticket/02-backend-health-endpoint` от `step-2-app-skeleton` (`550cd96`), коммиты `a1ee03d` (workspace и тулинг), `ebf2b78` (health + OpenAPI + экспорт), `8779e8b` (заглушка хранилища). Ветка интеграции `step-2-app-skeleton` осталась на `550cd96` и уже является предком HEAD.

Решения для следующих тикетов:

- **Базовый путь API.** Все API-маршруты — под `/api`: `GET /api/health` -> `200` `{"status":"ok"}`, `GET /api/openapi.json` -> OpenAPI 3.1.0. В документе пути относительные (`/health`), а `servers` задан как `[{"url":"/api"}]`; сгенерированный SDK возьмёт базовый URL `/api`. Тикет 03: проксировать `/api` на бэкенд `http://backend:3000` (CORS не нужен, запросы same-origin через dev-сервер фронтенда). Healthcheck бэкенда в `compose.yaml` обновлён на `http://127.0.0.1:3000/api/health`; порт 3000 опубликован на хост, прямой `curl` работает.
- **Экспорт OpenAPI.** `packages/backend/openapi.json` — закоммиченный детерминированный файл, который пишет `pnpm --filter @call-calendar/backend openapi:export` (скрипт `node src/export-openapi.ts`, Node 24 запускает TS напрямую). Повторный запуск не меняет файл (`git diff --exit-code` пуст). В `.oxfmtrc.json` добавлен `ignorePatterns: ["**/openapi.json"]`, чтобы форматтер не трогал сгенерированный артефакт; при необходимости `.oxfmtrc.json` можно расширить для сгенерированного SDK. Тикет 04: этот скрипт — источник для gate сгенерированного кода; тикет 03 читает `packages/backend/openapi.json` как вход генератора SDK.
- **Конфигурация и скрипты проверок.** В корневом `package.json` devDependencies: `typescript@6.0.3`, `oxlint@1.98.0`, `oxfmt@0.83.0`. В корне `.oxlintrc.json` (`correctness: error`) и `.oxfmtrc.json` (`singleQuote: false`, `semi: true`, `printWidth: 100`, игнор `openapi.json`). В `packages/backend/tsconfig.json` включены `strict: true`, `noEmit`, `NodeNext`, `allowImportingTsExtensions`, `erasableSyntaxOnly`, `verbatimModuleSyntax`, `types: ["node"]`. Скрипты пакета: `dev` (`node --watch src/index.ts`, слушает `0.0.0.0:3000`), `test` (`vitest run`), `typecheck` (`tsc --noEmit`), `lint` (`oxlint .`), `format` (`oxfmt .`, пишет), `format:check` (`oxfmt --check .`), `openapi:export`. Тикет 04 вызывает их как `pnpm --filter @call-calendar/backend <script>`. Заглушка хранилища: `packages/backend/src/storage.ts` (`Storage`, `InMemoryStorage`, `storage`); маршрутов кроме health и OpenAPI нет, БД не требуется.

Проверки в контейнере:

- TDD red: после `packages/backend/src/app.test.ts` без `app.ts` `./bin/dev run pnpm --filter @call-calendar/backend test` -> `Error: Cannot find module './app.ts'`, exit 1. После health-маршрута тот же тест зелёный; после добавления второго теста без OpenAPI-маршрута -> `expected 404 to be 200`, exit 1; после реализации OpenAPI -> `Test Files 1 passed (1)`, `Tests 2 passed (2)`.
- В запущенном контейнере (`./bin/dev exec sh -lc 'cd /workspace && ...'`): `test` -> `2 passed (2)` за 227ms; `typecheck` -> exit 0; `lint` -> `Found 0 warnings and 0 errors.`; `format:check` -> `All matched files use the correct format.`
- Намеренные нарушения и откат через `git checkout -- packages/backend/src/app.ts`: неиспользуемый импорт -> `eslint(no-unused-vars)` в `oxlint`, `Found 0 warnings and 1 error`, exit 1; `export const badType: number = "not a number";` -> `error TS2322: Type 'string' is not assignable to type 'number'.`, с `tsc --noEmit`, exit 1; `export const app =     new Hono( );` -> `Format issues found in above 1 files`, `oxfmt --check .`, exit 1. После отката все три команды снова зелёные.
- `./bin/dev up` -> `backend-1 Up (healthy) 0.0.0.0:3000->3000/tcp`, `frontend-1 Up (healthy)`, `dev-1 Up (healthy)`.
- С хоста: `curl -sS -i http://127.0.0.1:3000/api/health` -> `HTTP/1.1 200 OK`, `Content-Type: application/json`, тело `{"status":"ok"}`; `curl -sS http://127.0.0.1:3000/api/openapi.json` -> `{"openapi":"3.1.0",...,"servers":[{"url":"/api"}],...,"paths":{"/health":{"get":{...200...}}}}`.
- `./bin/dev down` -> контейнеры и сеть проекта удалены; `find . -name node_modules` на хосте пуст. `pnpm install` обновил `pnpm-lock.yaml`; pnpm 12 также дописал `minimumReleaseAgeExclude` в `pnpm-workspace.yaml`. Единственное изменение `compose.yaml` — путь healthcheck бэкенда на `/api/health`.
