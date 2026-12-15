# Доказательства приёмки шага 2

Проверка выполнена 2026-12-15 на macOS arm64, Docker Desktop 29.10.1 (Compose v5.8.1). Все команды запускались на хосте из корня репозитория. На момент проверок `check` сервисы были остановлены; сервисы сняты через `./bin/dev down` в конце.

## 1. `./bin/dev check` падает с ненулевым кодом на намеренном нарушении

### 1.1. Неиспользуемый импорт

В `packages/backend/src/app.ts` добавлена строка `import { Hono as UnusedHono } from "hono";`.

```text
$ ./bin/dev check
EXIT=1
[check] $ mise run check:generated
...
  x eslint(no-unused-vars): Identifier 'UnusedHono' is imported but never used.
   ,-[packages/backend/src/app.ts:3:18]
 2 | import { Hono } from "hono";
 3 | import { Hono as UnusedHono } from "hono";
   :                  ^^^^^|^^^^
   :                       `-- 'UnusedHono' is imported here
 4 |
   `----
  help: Consider removing this import.

Found 0 warnings and 1 error.
Finished in 7ms on 13 files with 96 rules using 12 threads.
Finished in 3.97s
[check] ERROR task failed
```

Откат: `git checkout -- packages/backend/src/app.ts`.

### 1.2. Неотформатированный файл

В `packages/backend/src/app.ts` добавлена строка `export const badlyFormatted    =    1;`.

```text
$ ./bin/dev check
EXIT=1
[check] $ mise run check:generated
...
Found 0 warnings and 0 errors.
Finished in 7ms on 13 files with 96 rules using 12 threads.
Checking formatting...

packages/backend/src/app.ts (0ms)

Format issues found in above 1 files. Run without `--check` to fix.
Finished in 8ms on 39 files using 12 threads.
Finished in 3.44s
[check] ERROR task failed
```

Откат: `git checkout -- packages/backend/src/app.ts`.

### 1.3. Устаревший SDK

В `packages/backend/src/app.ts` версия OpenAPI изменена с `"0.0.0"` на `"0.0.1"` без перегенерации SDK.

```text
$ ./bin/dev check
EXIT=1
[check] $ mise run check:generated
...
--- /tmp/tmp.HpsOBvqafj/openapi.json	2026-12-15 10:39:57.987605458 +0000
+++ packages/backend/openapi.json	2026-12-15 10:39:58.112307039 +0000
@@ -2,7 +2,7 @@
   "openapi": "3.1.0",
   "info": {
     "title": "Call Calendar API",
-    "version": "0.0.0"
+    "version": "0.0.1"
   },
   "servers": [
     {
Generated artifacts are stale or hand-edited. Run 'mise run gen' and commit the result.
[check:generated] ERROR task failed
Finished in 3.19s
[check] ERROR task failed
```

Откат: `git checkout -- packages/backend/src/app.ts`.

## 2. После отката `./bin/dev check` зелёный

```text
$ git status --porcelain
(пусто)

$ ./bin/dev check
EXIT=0
[check] $ mise run check:generated
...
Found 0 warnings and 0 errors.
Finished in 9ms on 13 files with 96 rules using 12 threads.
Checking formatting...

All matched files use the correct format.
Finished in 7ms on 39 files using 12 threads.
$ tsc --noEmit
$ tsc --noEmit
$ vitest run
 ✓ src/app.test.ts (2 tests)

 Test Files  1 passed (1)
      Tests  2 passed (2)

$ vitest run
 ✓ src/App.test.tsx (1 test)

 Test Files  1 passed (1)
      Tests  1 passed (1)

$ vite build
vite v8.4.3 building client environment for production...
✓ 956 modules transformed.
✓ built in 149ms
Finished in 6.27s
```

## 3. Фронтенд открывается в браузере на хосте по опубликованному порту

```text
$ ./bin/dev up
EXIT=0

$ ./bin/dev ps
NAME                                       IMAGE                     COMMAND                  SERVICE    CREATED          STATUS                    PORTS
ticket-06-docs-and-acceptance-backend-1    call-calendar-dev:local   "docker-entrypoint.s…"   backend    11 seconds ago   Up 10 seconds (healthy)   0.0.0.0:3000->3000/tcp, [::]:3000->3000/tcp
ticket-06-docs-and-acceptance-dev-1        call-calendar-dev:local   "docker-entrypoint.s…"   dev        11 seconds ago   Up 10 seconds (healthy)
ticket-06-docs-and-acceptance-frontend-1   call-calendar-dev:local   "docker-entrypoint.s…"   frontend   11 seconds ago   Up 5 seconds (healthy)    0.0.0.0:5173->5173/tcp, [::]:5173->5173/tcp
```

Страница открыта в настоящем браузерном движке одноразовым контейнером `chromedp/headless-shell` (запуск с `--rm --name t06-browser`, том с `evidence/`, окно 1280x800, remote debugging на 9223, URL `http://192.168.65.254:5173/` — IP-адрес хоста Docker Desktop, полученный из резолва `host.docker.internal`). Запрос с заголовком `Host: host.docker.internal` Vite dev-сервер отклоняет с `403 Forbidden`, поэтому использован IP-адрес опубликованного порта 5173.

В логах браузера: `[vite] connecting...`, `[vite] connected.`, сообщение React DevTools. Затем одноразовый контейнер `node:24-bookworm-slim` с временным CDP-скриптом (в репозиторий не добавлялся) прочитал текст страницы и сохранил снимок:

```text
$ docker run --rm --network container:t06-browser \
    -v <temp>/cdp-screenshot.mjs:/script.mjs:ro \
    -v "$PWD/.scratch/step-2-app-skeleton/evidence:/out" \
    node:24-bookworm-slim node /script.mjs
BODY_TEXT_START
Call Calendar

Backend status: ok
BODY_TEXT_END
SCREENSHOT_WRITTEN /out/frontend-shell.png
Warning: Detected unsettled top-level await at file:///script.mjs:45
```

Снимок: `.scratch/step-2-app-skeleton/evidence/frontend-shell.png` (`PNG image data, 1280 x 800, 8-bit/color RGB, non-interlaced`, 8934 байта). На нём виден заголовок оболочки **Call Calendar** и строка **Backend status: ok**, полученная через сгенерированный SDK (`getHealth()` -> same-origin `/api/health` -> прокси Vite -> бэкенд), без подмены SDK.

![Оболочка фронтенда и статус бэкенда](evidence/frontend-shell.png)

Одноразовый контейнер `t06-browser` и образ `chromedp/headless-shell:latest` после проверки удалены (`docker rmi chromedp/headless-shell:latest` -> `image removed`).

## 4. Health-эндпоинт бэкенда отвечает по своему порту

```text
$ curl -sS -i http://127.0.0.1:3000/api/health
HTTP/1.1 200 OK
Content-Type: application/json
Date: Tue, 15 Dec 2026 10:40:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Content-Length: 15

{"status":"ok"}

$ curl -sS -o /dev/null -w '%{http_code} %{content_type}\n' http://127.0.0.1:3000/api/openapi.json
200 application/json

$ curl -sS -i http://127.0.0.1:5173/api/health
HTTP/1.1 200 OK
Vary: Origin
content-type: application/json
date: Tue, 15 Dec 2026 10:40:28 GMT
connection: close
content-length: 15

{"status":"ok"}
```

Остановка и уборка:

```text
$ ./bin/dev down
EXIT=0
$ find . -name node_modules -not -path './.git/*' | wc -l
       0
```
