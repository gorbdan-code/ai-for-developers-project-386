# 06: Документация и доказательства

**What to build:** Ревьюер запускает проект по README, не читая исходники: в нём назван реальный стек, требуется Docker, описаны установка и использование. ИИ-агент работает по `AGENTS.md`: там есть рабочие команды, запрет ручных правок сгенерированных файлов, запрет отключать правила линта и правила коммитов. Координатор проверяет приёмку по записанным доказательствам. Решения и ограничения — в спеке шага (`.scratch/step-2-app-skeleton/spec.md`), решения «Документация», «Доказательство работоспособности» и «Ручная приёмка». Имплементор не коммитит и не пушит.

**Blocked by:** 05: Git-хуки.

**Status:** resolved

- [x] README называет реальный стек вместо «Разное», требует Docker, описывает установку и использование; заглушки убраны
- [x] В `AGENTS.md` есть рабочие команды, запрет ручных правок сгенерированных файлов, запрет отключать правила линта и правила коммитов
- [x] Существующие разделы `AGENTS.md` не перезаписаны и не сокращены
- [x] Доказательства приёмки записаны: команда и её вывод для падающей и зелёной проверки, для открытого в браузере фронтенда и для отвечающего health-эндпоинта

## Comments

Ветка `ticket/06-docs-and-acceptance` от `step-2-app-skeleton` (`cbb4b1f`). Обновлены `README.md` (реальный стек, Docker в требованиях, установка, использование, заглушки и комментарии-подсказки убраны; сценарий, бейдж, блок тестов Хекслета и раздел «О Хекслете» сохранены) и `AGENTS.md` (существующие разделы не изменены, в конец добавлен раздел на русском с назначением, стеком, командами через `./bin/dev`, запретом ручных правок сгенерированных файлов и ослабления проверок, правилами Conventional Commits на английском, включая merge-коммиты).

Приёмка записана в `.scratch/step-2-app-skeleton/acceptance.md`:

- `./bin/dev check` падает с exit 1 на неиспользуемом импорте (`eslint(no-unused-vars)`, `Found 0 warnings and 1 error.`), неотформатированном файле (`Format issues found in above 1 files.`), устаревшем SDK (`Generated artifacts are stale or hand-edited...`, diff `openapi.json` `"version": "0.0.0"` -> `"0.0.1"`).
- После отката `git checkout -- packages/backend/src/app.ts` и пустого `git status --porcelain`: `./bin/dev check` -> exit 0 (`Found 0 warnings and 0 errors.`, `All matched files use the correct format.`, `Tests 2 passed (2)` + `1 passed (1)`, `✓ built in 149ms`, `Finished in 6.27s`).
- `./bin/dev up` -> exit 0, все три сервиса healthy, порты `0.0.0.0:3000->3000/tcp` и `0.0.0.0:5173->5173/tcp`. Одноразовый headless Chromium (контейнер `chromedp/headless-shell`, удалён после проверки) открыл страницу по опубликованному порту 5173: в DOM `Call Calendar` и `Backend status: ok` (через сгенерированный SDK, без мока), снимок `.scratch/step-2-app-skeleton/evidence/frontend-shell.png` (1280x800 PNG). Запрос с `Host: host.docker.internal` Vite отклоняет с 403, поэтому браузер обращался по IP хоста Docker Desktop `192.168.65.254:5173`.
- `curl -sS -i http://127.0.0.1:3000/api/health` -> `HTTP/1.1 200 OK`, `{"status":"ok"}`; `http://127.0.0.1:3000/api/openapi.json` -> `200 application/json`; прокси `http://127.0.0.1:5173/api/health` -> `200`, `{"status":"ok"}`.
- `./bin/dev down` -> exit 0, на хосте `find . -name node_modules -not -path './.git/*' | wc -l` -> `0`; образ `chromedp/headless-shell:latest` удалён.
- `./bin/dev check` после правок документации -> exit 0 (включая форматирование новых markdown-файлов). Не проверялось: реальный GitHub Actions и push (push не выполнялся); git-хуки проверены ранее в тикете 05 и в linked worktree не устанавливались.
