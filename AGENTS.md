## Agent skills

### Issue tracker

Issues and specs live as markdown files under `.scratch/<feature-slug>/` in this repo. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five triage roles; the label string equals the role name. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Проект «Календарь звонков»

Назначение и стек: монорепозиторий на TypeScript (pnpm workspaces). Бэкенд — Hono + zod, OpenAPI 3.1 из zod-схем; фронтенд — Vite + React + Mantine и типизированный SDK, сгенерированный из OpenAPI. Тесты — Vitest, проверки — oxlint, oxfmt и `tsc --noEmit` (strict), тулчейн — mise. Вся разработка идёт в Docker-контейнерах; на хосте нужны только Docker с Compose, git и редактор.

Рабочие команды (запускаются с хоста, выполняются в контейнере):

- `./bin/dev up` — собрать dev-образ, установить зависимости и запустить сервисы; фронтенд — http://localhost:5173, health бэкенда — http://localhost:3000/api/health.
- `./bin/dev check` — обязательная заслонка перед тем, как считать изменение готовым: gate сгенерированного кода, линтер, формат, типы, тесты обоих пакетов и сборка фронтенда.
- `./bin/dev fix` — только безопасные автофиксы линтера и форматтера.
- `./bin/dev gen` — перегенерировать `packages/backend/openapi.json` и `packages/frontend/src/api/generated/**`.
- `./bin/dev down` — остановить сервисы; `./bin/dev ps`, `./bin/dev logs`, `./bin/dev shell`, `./bin/dev exec <cmd...>`, `./bin/dev run <cmd...>`, `./bin/dev install`, `./bin/dev help`.
- `./bin/install-hooks` — установить git-хуки; работает только в обычном клоне (не в linked worktree) и после `./bin/dev up` или `./bin/dev install`.

Правила:

- Не редактировать вручную сгенерированные файлы `packages/backend/openapi.json` и `packages/frontend/src/api/generated/**`: менять схемы или исходный код и запускать `./bin/dev gen`.
- Не отключать правила линтера, не подавлять ошибки и не ослаблять проверки (`oxlint`, `oxfmt`, `tsc`, тесты, gate сгенерированного кода), чтобы пройти `./bin/dev check`. Исправлять причину; для форматирования и безопасных автофиксов использовать `./bin/dev fix`.
- Коммиты — только Conventional Commits, сообщения на английском, как в текущей истории. Правило распространяется и на merge-коммиты: при слиянии задавать сообщение в Conventional-форме, например `chore: merge ticket NN ...`. Существующую историю не переписывать.
