# 03: Фронтенд открывается и показывает статус бэкенда через SDK

**What to build:** Разработчик запускает фронтенд одной командой, открывает его в браузере на хосте и видит оболочку приложения и статус, полученный из бэкенда. Фронтенд обращается к бэкенду только через типизированный SDK, сгенерированный из OpenAPI-документа; dev-сервер проксирует путь API на бэкенд, так что CORS и порты вручную не настраиваются. Сломанный рендер роняет прогон тестов. Решения и ограничения — в спеке шага (`.scratch/step-2-app-skeleton/spec.md`), решение «Контракт API» и раздел «Testing Decisions». Имплементор не коммитит и не пушит.

**Blocked by:** 02: Бэкенд отвечает на health-эндпоинт.

**Status:** resolved

- [x] Страница открывается в браузере на хосте по опубликованному порту, оболочка видна
- [x] Запросы к API проходят через прокси dev-сервера на бэкенд
- [x] Фронтенд вызывает бэкенд только через сгенерированный SDK; SDK воспроизводится одной командой
- [x] Сгенерированный код проходит проверку типов; условия из решения «Контракт API» соблюдены
- [x] Smoke-тест рендерит страницу с подменённым на границе модуля клиентом SDK и проверяет, что заголовок виден
- [x] Продакшен-сборка фронтенда проходит

## Comments

Ветка `ticket/03-frontend-shell-with-sdk` от `step-2-app-skeleton` (`6196786`), коммиты `4c64b10` (фронтенд, SDK, конфиги и lock-файл). Ветка интеграции `step-2-app-skeleton` осталась на `6196786` и является предком HEAD.

Решения для следующих тикетов:

- **Где лежит SDK.** `packages/frontend/src/api/generated/` (16 файлов, закоммичены). Команда воспроизведения одна: `pnpm --filter @call-calendar/frontend sdk:generate` -> `pnpm --filter @call-calendar/backend openapi:export && openapi-ts -i ../backend/openapi.json -o src/api/generated`. Скрипт сначала переэкспортирует `packages/backend/openapi.json` из zod-схем, затем генерирует SDK из этого файла; генератор вызывается без флага `-c`/`--client`. Повторный запуск детерминирован: после двух прогонов подряд `git status --porcelain` пуст. Тикет 04: gate сгенерированного кода вызывает эту команду и падает на любом diff; ручная правка сгенерированных файлов даёт diff.
- **Линт и формат сгенерированного.** Сгенерированные файлы исключены из oxlint (корневой `.oxlintrc.json`: `ignorePatterns: ["**/src/api/generated/**"]`) и из oxfmt (корневой `.oxfmtrc.json`: `ignorePatterns: ["**/openapi.json", "**/src/api/generated/**"]`). В `tsc --noEmit` они входят и проходят `strict`; `dom.iterable` подключён в `packages/frontend/tsconfig.json` (`lib: ["ES2023", "DOM", "DOM.Iterable"]`), TypeScript остаётся 6.0.3.
- **Прокси и базовый URL.** `packages/frontend/vite.config.ts`: dev-сервер слушает `0.0.0.0:5173` (`strictPort: true`), проксирует `/api` на `http://backend:3000` (`changeOrigin: true`). В OpenAPI-документе `servers: [{"url":"/api"}]`, поэтому сгенерированный `client.gen.ts` берёт `baseUrl: "/api"`, а `getHealth()` запрашивает `/health` -> в браузере same-origin `/api/health` на 5173 -> бэкенд `/api/health` на 3000. CORS не нужен, `compose.yaml` не менялся, healthcheck фронтенда (`GET /` на 5173) проходит.
- **Скрипты фронтенд-пакета.** `dev` (`vite`), `build` (`vite build`), `test` (`vitest run`), `typecheck` (`tsc --noEmit`), `lint` (`oxlint .`), `format` (`oxfmt .`), `format:check` (`oxfmt --check .`), `sdk:generate`. Тикет 04 вызывает их как `pnpm --filter @call-calendar/frontend <script>`; `dev-placeholder.mjs` удалён. Root `pnpm-workspace.yaml` дополнен pnpm 12 автоматически (`minimumReleaseAgeExclude` для `@types/react@19.3.4`).
- **Smoke-тест.** `packages/frontend/src/App.test.tsx` (Vitest + jsdom, setup `src/test/setup.ts` с jest-dom, заглушкой `matchMedia` и cleanup) подменяет модуль `./api/generated/sdk.gen` через `vi.mock` (`getHealth` -> `{ data: { status: "ok" } }`) и проверяет видимый заголовок `Call Calendar` и статус `Backend status: ok`. Сети и dev-сервера нет. Приложение `src/App.tsx` (MantineProvider + AppShell, без роутинга) вызывает только сгенерированный `getHealth`.

Проверки в контейнере:

- TDD red: до `src/App.tsx` `./bin/dev run pnpm --filter @call-calendar/frontend test` -> `Failed to resolve import "./App" from "src/App.test.tsx"`, exit 1. После реализации: `Test Files 1 passed (1)`, `Tests 1 passed (1)`.
- В запущенном `dev`-контейнере (`./bin/dev exec sh -lc 'cd /workspace && ...'`): `test` -> `1 passed (1)`; `typecheck` (`tsc --noEmit`) -> exit 0; `lint` -> `Found 0 warnings and 0 errors.` (6 files); `format:check` -> `All matched files use the correct format.` (9 files); `build` -> `vite v8.4.3`, `✓ 956 modules transformed`, `✓ built in 154ms`, `dist/index.html 0.39 kB`.
- Намеренные нарушения и откат через `git checkout -- packages/frontend/src/App.tsx`: `export const brokenType: number = "not a number";` -> `error TS2322: Type 'string' is not assignable to type 'number'.`, `typecheck` exit 1; `const unusedValue = 1;` -> `Found 0 warnings and 1 error.`, `lint` exit 1; `export const badlyFormatted    =    1;` -> `Format issues found in above 1 files.`, `format:check` exit 1. После отката рабочее дерево чистое, проверки зелёные.
- Детерминизм SDK: два последовательных `./bin/dev run pnpm --filter @call-calendar/frontend sdk:generate` -> оба exit 0, после каждого `git status --porcelain` пуст.
- `./bin/dev up` -> `backend-1 Up (healthy) 0.0.0.0:3000->3000/tcp`, `frontend-1 Up (healthy) 0.0.0.0:5173->5173/tcp`, `dev-1 Up (healthy)`.
- С хоста: `curl -sS -i http://127.0.0.1:5173/` -> `HTTP/1.1 200 OK`, `Content-Type: text/html`, HTML с `<title>Call Calendar</title>` и `<div id="root"></div>`; `curl -sS -i http://127.0.0.1:5173/api/health` -> `HTTP/1.1 200 OK`, `content-type: application/json`, тело `{"status":"ok"}`; `curl -sS -i http://127.0.0.1:3000/api/health` -> `HTTP/1.1 200 OK`, `Content-Type: application/json`, тело `{"status":"ok"}`. Логи фронтенда: `VITE v8.4.3 ready in 179 ms`, Network `http://172.19.0.4:5173/`.
- `./bin/dev down` -> контейнеры и сеть удалены; `find . -name node_modules` на хосте даёт 0 результатов.

Не проверено: визуальный рендер в настоящем браузере (браузерная автоматизация вне области шага); оболочка проверена smoke-тестом в jsdom и отдачей страницы dev-сервером по 5173.
