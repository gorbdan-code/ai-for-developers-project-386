# 01: Среда разработки в контейнере

**What to build:** Разработчик поднимает окружение одной командой на хосте и получает тулчейн (Node, mise, pnpm, hk, git), ничего не ставя на ноутбук. Вся разработка идёт в контейнерах; на хосте нужны только Docker с Compose, git и редактор. Зависимости живут в volume контейнера, исходники — в bind mount. Решения и ограничения — в спеке шага (`.scratch/step-2-app-skeleton/spec.md`), раздел «Implementation Decisions». Имплементор не коммитит и не пушит.

**Blocked by:** None (can start immediately).

**Status:** resolved

- [x] Dev-образ собирается; базовый образ Node закреплён по digest; внутри доступны Node, mise, pnpm, hk и git
- [x] Обёртка на хосте поднимает окружение одной командой, останавливает одной командой, показывает логи и даёт shell контейнера
- [x] Версии инструментов зафиксированы в `mise.toml`; установка зависимостей идёт по lock-файлу
- [x] На хосте не появляется `node_modules`; файл, созданный в контейнере, на хосте принадлежит пользователю
- [x] Конфигурация Dev Containers использует тот же образ, что и разработка
- [x] Артефакты сборки, покрытие, локальные переопределения тулчейна и снимки страниц игнорируются git

## Comments

Проверено на macOS arm64, Docker Desktop 29.10.1, Compose v5.8.1.

Версии: Node 24.24.0 (`node:24-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8`), mise v2026.12.8 (ARG в `Dockerfile`), pnpm 12.29.0, hk 2.17.0 (в `mise.toml` и `package.json`, lock в `pnpm-lock.yaml`).

- Сборка образа: `docker compose build` -> `Image call-calendar-dev:local Built`. Внутри образа: `node -v` -> `v24.24.0`, `mise --version` -> `2026.12.8`, `pnpm --version` -> `12.29.0`, `hk --version` -> `hk 2.17.0`, `git --version` -> `git version 2.39.5`.
- Контрольная точка: `./bin/dev up` -> `backend-1 ... Up (healthy) 0.0.0.0:3000->3000/tcp`, `dev-1 ... Up (healthy)`, `frontend-1 ... Up (healthy) 0.0.0.0:5173->5173/tcp`. `./bin/dev ps` показывает все три сервиса healthy.
- HTTP на хосте: `curl -fsS http://127.0.0.1:3000/health` -> `{"status":"ok"}`; `curl -fsS http://127.0.0.1:5173/` -> HTML заглушки.
- Обёртка: `./bin/dev exec node -e 'console.log("exec-ok", process.cwd())'` -> `exec-ok /workspace`; `./bin/dev exec node -v` -> `v24.24.0`; `./bin/dev exec pnpm -v` -> `12.29.0`; `./bin/dev exec hk --version` -> `hk 2.17.0`; `./bin/dev exec git --version` -> `git version 2.39.5`; `./bin/dev run node -e '...'` -> `one-off-ok /workspace`. `./bin/dev install` -> `pnpm install --frozen-lockfile` -> `Already up to date`.
- Права: `./bin/dev exec sh -lc 'echo hello > /workspace/.container-owned-test'`; на хосте `stat -f '%Su:%Sg %N' .container-owned-test` -> `gorbdan:staff .container-owned-test`.
- Формы shell в запущенном `dev`: `./bin/dev exec sh -lc ...`, `sh -c ...`, `bash -lc ...`, `bash -c ...` находят node (`/usr/local/share/mise/shims/node` или путь mise), `v24.24.0`, pnpm `12.29.0`, hk `2.17.0` и git `2.39.5`. В login `sh` PATH восстанавливается скриптом `/etc/profile.d/mise.sh` (`PATH=/usr/local/share/mise/shims:...`).
- `node_modules`: зависимости устанавливаются в именованные volume `node_modules_root`, `node_modules_backend`, `node_modules_frontend` (префикс проекта Compose — имя каталога worktree). Пока сервисы запущены, Docker Desktop создаёт на хосте пустые mountpoint-каталоги `node_modules`, `packages/backend/node_modules`, `packages/frontend/node_modules`; зависимостей в них нет, содержимое живёт только в volume. После `./bin/dev down` обёртка удаляет эти каталоги через `rmdir`, только если они пусты; непустые каталоги не трогаются. После остановки `find . -name node_modules` на хосте даёт 0 результатов.
- Заглушки заслонок: `./bin/dev check`, `./bin/dev fix`, `./bin/dev gen` -> exit 1 с сообщением `mise run <task> is not implemented yet: ticket 04 ...`; проверено и через `exec` (сервисы запущены), и через `run --rm` (сервисы остановлены).
- Остановка: `./bin/dev down` -> все контейнеры и сеть проекта удалены, пустые host-каталоги `node_modules` удалены; именованные volume сохраняются.

Решения для следующих тикетов: подкоманды обёртки `up`, `down`, `logs`, `ps`, `shell`, `exec`, `run`, `install`, `check`, `fix`, `gen`; `exec` — в уже запущенный `dev`-контейнер, `run` — разовый `run --rm`, задачи `install/check/fix/gen` сами выбирают `exec`, если `dev` запущен, иначе `run --rm`. Имя Compose-проекта не задано явно: оно берётся из имени каталога worktree, поэтому у каждого worktree свои контейнеры и volume; опубликованные порты 3000 и 5173 фиксированы, поэтому одновременно сервисы может держать только один worktree. Заглушки для замены: `packages/backend/dev-placeholder.mjs` (тикет 02) и `packages/frontend/dev-placeholder.mjs` (тикет 03), вместе с полем `scripts.dev` в соответствующих `package.json`; healthcheck бэкенда ждёт `/health` на 3000, фронтенда — `/` на 5173, фронтенд должен слушать `0.0.0.0`.

Дополнение (ticket 04): одноразовые пути обёртки (`run` и fallback задач `install/check/fix/gen` при остановленном `dev`) теперь тоже вызывают тот же `rmdir`-cleanup пустых mountpoint-каталогов `node_modules` сразу после выхода контейнера; непустые каталоги не удаляются.

Дополнение (Dev Containers): в `.devcontainer/devcontainer.json` добавлен `postStartCommand` `mise run install`, чтобы при открытии проекта в Dev Container зависимости из lock-файла сразу устанавливались в volumes контейнера; проверено на пустых volumes: `docker compose down -v`, затем `./bin/dev run mise run install` -> exit 0, внутри контейнера `pnpm exec tsc --version` -> `Version 6.0.3` и `packages/frontend/node_modules/@mantine/core/package.json` присутствует.
