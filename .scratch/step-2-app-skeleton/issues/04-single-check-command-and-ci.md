# 04: Одна команда проверок и CI на каждый push

**What to build:** Разработчик считает изменение готовым, когда прошла одна команда проверок на хосте: она запускает в контейнере gate сгенерированного кода, линтер, проверку формата, проверку типов, тесты обоих пакетов и сборку фронтенда. Отдельная команда применяет только безопасные автофиксы. GitHub Actions собирает тот же образ и запускает ту же команду на каждый push. Решения и ограничения — в спеке шага (`.scratch/step-2-app-skeleton/spec.md`), решения «Состав `mise run check`», «CI» и «Доказательство работоспособности». Имплементор не коммитит и не пушит.

**Blocked by:** 03: Фронтенд открывается и показывает статус бэкенда через SDK.

**Status:** resolved

- [x] Одна команда на хосте запускает в контейнере все проверки: gate сгенерированного кода, линтер, формат, типы, тесты обоих пакетов, сборку фронтенда
- [x] Команда падает с ненулевым кодом, если сгенерированные артефакты устарели или изменены руками
- [x] Каждая проверка по отдельности завершается с ненулевым кодом при нарушении
- [x] Отдельная команда применяет только безопасные автофиксы линтера и форматтера
- [x] Команда показана падающей на намеренно внесённом нарушении и зелёной после отката
- [x] GitHub Actions собирает тот же образ и запускает ту же команду на push в любую ветку; действия закреплены по полному SHA
- [x] Существующий workflow проверки Хекслета не изменён

## Comments

Ветка `ticket/04-single-check-command-and-ci` от `step-2-app-skeleton` (`54d1668`), коммит `3d41832` (задачи `gen`, `check`, `check:generated`, `fix` в `mise.toml` и workflow `.github/workflows/ci.yml`).

Решения и реализация:

- `mise run check` (`depends = ["install"]`, поэтому самодостаточен на чистом чекауте с пустыми volume) последовательно выполняет: `mise run check:generated`, `lint` обоих пакетов, `format:check` обоих пакетов, `typecheck` обоих пакетов, `test` обоих пакетов, `build` фронтенда. Все команды идут под `set -eu` в одном скрипте, падение любой останавливает прогон с её ненулевым кодом; более поздние шаги не маскируют ранние.
- `check:generated` не использует git (работает в worktree, где `.git` — файл): снимает копии `packages/backend/openapi.json` и `packages/frontend/src/api/generated/` во временный каталог, запускает `pnpm --filter @call-calendar/frontend sdk:generate`, сравнивает `diff -ru` и при любом расхождении восстанавливает исходные файлы, печатает diff и выходит с 1. Ручная правка артефактов или устаревание после изменения схемы падают; рабочее дерево gate не меняет.
- `mise run gen` (`depends = ["install"]`) запускает `pnpm --filter @call-calendar/frontend sdk:generate` — переэкспорт OpenAPI и генерацию SDK. Два прогона подряд: `./bin/dev gen` -> exit 0, `./bin/dev gen` -> exit 0, `git status --porcelain` не показывает изменений артефактов.
- `mise run fix` (`depends = ["install"]`) запускает только безопасные автофиксы: `oxlint --fix .` в обоих пакетах (без `--fix-suggestions`/`--fix-dangerously`) и `oxfmt .` в обоих пакетах. Все четыре команды выполняются даже при ошибке линтера, итоговый код 1, если что-то осталось неисправленным. Генерацию не вызывает, сгенерированные файлы исключены конфигами линтера/форматтера.

Доказательства (все команды через `./bin/dev` в контейнере; намеренные правки откатывались `git checkout --`/копией):

- Зелёный `./bin/dev check` при остановленных сервисах и пустых volume: `install` поставил 182 пакета (`Done in 7.2s using pnpm v12.29.0`), `check:generated` прошёл, `oxlint` -> `Found 0 warnings and 0 errors.` (6 files в каждом пакете), `oxfmt --check` -> `All matched files use the correct format.` (8 и 9 files), оба `tsc --noEmit` без вывода, `vitest run` -> backend `Tests 2 passed (2)`, frontend `Tests 1 passed (1)`, `vite build` -> `✓ built in 146ms`, exit 0 (`Finished in 10.67s`).
- Зелёный `./bin/dev check` в запущенном `dev`-контейнере (`./bin/dev up` -> все три сервиса Healthy): exit 0, `Finished in 8.35s`; `./bin/dev down` -> exit 0, `find . -name node_modules` на хосте -> 0.
- Неиспользуемый импорт: добавлен `import { Hono as UnusedHono } from "hono";` в `packages/backend/src/app.ts`; `./bin/dev check` -> exit 1, `eslint(no-unused-vars): Identifier 'UnusedHono' is imported but never used.`, `Found 0 warnings and 1 error.`, `ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL`. После отката `check` зелёный (exit 0).
- Формат: добавлено `export const badlyFormatted    =    1;` в `packages/backend/src/app.ts`; `./bin/dev check` -> exit 1, `src/app.ts (0ms)`, `Format issues found in above 1 files. Run without --check to fix.`, `ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL`. После отката `check` зелёный.
- Типы: добавлено `export const brokenType: number = "not a number";` в `packages/frontend/src/App.tsx`; `./bin/dev check` -> exit 1, `src/App.tsx(50,14): error TS2322: Type 'string' is not assignable to type 'number'.`, `ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL`. После отката `check` зелёный.
- Тесты: в `packages/frontend/src/App.test.tsx` ожидание `Backend status: ok` заменено на `Backend status: broken`; `./bin/dev check` -> exit 1, `Test Files 1 failed (1)`, `Tests 1 failed (1)`, `[ELIFECYCLE] Test failed.`, `ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL`. После отката `check` зелёный.
- Сборка фронтенда: в `packages/frontend/index.html` путь `/src/main.tsx` заменён на `/src/missing-entry.tsx`; `./bin/dev check` -> exit 1, `✗ Build failed in 17ms`, `Error: Failed to resolve /src/missing-entry.tsx from /workspace/packages/frontend/index.html`, `ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL`. После отката `check` зелёный.
- Ручная правка SDK: добавлен комментарий в `packages/frontend/src/api/generated/types.gen.ts`; `./bin/dev check` -> exit 1, `diff -ru /tmp/.../generated/types.gen.ts packages/frontend/src/api/generated/types.gen.ts`, в diff `-// hand-edited generated file`, `Generated artifacts are stale or hand-edited. Run 'mise run gen' and commit the result.`; после провала содержимое файла восстановлено (sha до и после совпал), после отката `check` зелёный.
- Устаревшие артефакты: в `packages/backend/src/app.ts` версия OpenAPI изменена `0.0.0` -> `0.0.1` без перегенерации; `./bin/dev check` -> exit 1, diff `openapi.json`: `-"version": "0.0.0"` / `+"version": "0.0.1"`, `Generated artifacts are stale or hand-edited...`. После отката `check` зелёный.
- Ручная правка OpenAPI: в `packages/backend/openapi.json` title заменён на `Edited API`; `./bin/dev check` -> exit 1, diff `openapi.json`: `-"title": "Edited API"` / `+"title": "Call Calendar API"`, `Generated artifacts are stale or hand-edited...`. После отката `check` зелёный.
- `fix` на безопасном нарушении линтера и формата: в `packages/backend/src/app.ts` добавлены метка `unused:` (правило `eslint(no-unused-labels)`) и `return   value;`, плюс неотформатированная строка; `./bin/dev fix` -> exit 0, `oxlint` -> `Found 0 warnings and 0 errors.`, `oxfmt .` -> `Finished in 5ms on 8 files` и `Finished in 6ms on 9 files`; метод исправлен на `{ return value; }`, неотформатированная строка отформатирована. В том же прогоне намеренная правка сгенерированного файла и ошибка типа `brokenType` остались без изменений (sha сгенерированного файла совпал), то есть `fix` не перегенерирует артефакты и не меняет поведение/типы.
- `fix` при неисправимом безопасным автофиксом нарушении: неиспользуемый импорт + неотформатированная строка -> `./bin/dev fix` -> exit 1 (`eslint(no-unused-vars)`, `Found 0 warnings and 1 error`), но `oxfmt .` всё равно выполнился и отформатировал строку; импорт не тронут. После отката рабочее дерево чистое.

CI (`.github/workflows/ci.yml`):

- Триггер `on: push` без фильтра веток; `permissions: contents: read`; один job `check` на `ubuntu-latest`; шаги: `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`, `docker compose build`, `./bin/dev check`. Единственное действие закреплено по полному SHA; образ и команда те же, что проверены локально. Workflow `.github/workflows/hexlet-check.yml` и `.github/workflows/README.md` не изменены.
- Валидация без push: YAML разбирается `python3 -c 'import yaml; ...'` (получены name/on/permissions/jobs/steps); SHA `3d3c42e5aac5ba805825da76410c181273ba90b1` подтверждён `curl https://api.github.com/repos/actions/checkout/git/ref/tags/v7.0.1` и `git ls-remote https://github.com/actions/checkout.git refs/tags/v7.0.1` (оба вернули тот же коммит для тега `v7.0.1`); `docker buildx build --platform linux/amd64 -f Dockerfile .` -> exit 0 (`exporting to image ... done`), образ собирается под архитектуру раннеров CI.
- Не проверено: сам workflow в GitHub Actions не запускался, потому что ветка не пушилась и пуш не выполнялся (нужен push с согласия пользователя).

Дополнение (follow-up, коммит `0ad13c1`): одноразовые пути обёртки `bin/dev` оставляли на хосте три пустых mountpoint-каталога `node_modules` (`node_modules`, `packages/backend/node_modules`, `packages/frontend/node_modules`) после `docker compose run --rm`. В `bin/dev` выделена функция `cleanup_node_modules` с тем же пустым-only `rmdir`, что был в `down`; теперь её вызывают `down`, ветка `run` и fallback `run_task` (задачи `install`, `check`, `fix`, `gen` при остановленном `dev`); код возврата команды при этом сохраняется.

Проверки follow-up (Docker Desktop, macOS arm64):

- Услуги остановлены: `./bin/dev check` -> exit 0 (`Finished in 6.14s`), затем `find . -name node_modules -not -path './.git/*' | wc -l` -> `0`.
- Услуги запущены: `./bin/dev up` -> exit 0, `./bin/dev check` -> exit 0, `./bin/dev down` -> exit 0, затем `find . -name node_modules -not -path './.git/*' | wc -l` -> `0`.
- Непустой каталог сохраняется: создан `node_modules/keep-me` (`mkdir -p node_modules && printf x > node_modules/keep-me`), выполнен `./bin/dev check` -> exit 0, `[ -f node_modules/keep-me ]` -> `yes`, `find . -name node_modules -not -path './.git/*' | wc -l` -> `1` (только `./node_modules`; пустые каталоги пакетов удалены), затем каталог удалён вручную `rm -rf node_modules`, повторный `find ... | wc -l` -> `0`.
- Дополнительно: `./bin/dev run sh -lc 'echo run-ok'` при остановленных услугах -> exit 0, `find ... | wc -l` -> `0`; `./bin/dev run sh -lc 'exit 7'` -> exit `7` (код возврата сохранён), `find ... | wc -l` -> `0`; `./bin/dev install` -> exit 0, `find ... | wc -l` -> `0`.
