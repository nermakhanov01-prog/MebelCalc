# Stage 0 — Environment Gate (MebelCalc v1.0)

**Дата первичной проверки:** 2026-12-28 (UTC+5)
**Повторная сверка:** 2026-12-28 22:37 (UTC+5)
**Запрошенная директория:** `/Users/a/Desktop/Projects/Мебельщик`
**Рекомендуемая директория по ТЗ:** `~/Developer/Projects/MebelCalc/`
**Рабочая директория:** `/Users/a/Developer/Projects/MebelCalc`
**Вердикт:** **PASSED**. Проект перенесён за пределы iCloud Drive, Node.js запускается в Docker.

В `/Users/a/Desktop/Projects/Мебельщик` лежит только указатель `README.md`. Исходники хранятся в `~/Developer/Projects/MebelCalc`.

## 1. Сводка проверок

| # | Проверка | Результат | Статус |
|---|---|---|---|
| 1 | Рабочая директория | `~/Developer/Projects/MebelCalc`; в Desktop/`Мебельщик` только указатель | PASS |
| 2 | Дисковое пространство | 742 GiB свободно из 926 GiB (повторная сверка 22:37) | PASS |
| 3 | Docker и Docker Compose | Docker 29.10.2, Compose v5.8.1, демон запущен | PASS |
| 4 | Node.js и Git | Git 2.39.5 есть; Node.js и npm на хосте отсутствуют, используются в Docker | RESOLVED |
| 5 | Существующие проекты и сервисы | 22 работающих контейнера, ничего не изменено | PASS |
| 6 | Конфликты портов | Заняты 3001, 3010, 3020, 3030, 5434, 5435; выбраны 3040 и 5436 | PASS |
| 7 | iCloud Drive | `~/Desktop` синхронизируется с iCloud Drive; проект перенесён в `~/Developer/Projects/MebelCalc` | RESOLVED |
| 8 | Локальная сборка и тестирование | Возможны внутри Docker; smoke Stage 0 выполнялся во временных контейнерах `--rm` | PASS (через Docker) |

## 2. Хост

- macOS 26.6.2, arm64
- 15 логических ядер, 24 GiB RAM
- Docker VM: 15 CPU, 7.75 GiB RAM
- Текущее потребление RAM работающими контейнерами: около 3.5 GiB (повторная сверка 22:37)

## 3. iCloud Drive

```text
$ defaults read com.apple.finder FXICloudDriveDesktop
1
$ xattr -p com.apple.file-provider-domain-id ~/Desktop
com.apple.CloudDocs.iCloudDriveFileProvider/<id>
$ xattr ~/Desktop
com.apple.file-provider-domain-id
com.apple.fileprovider.detached#B
com.apple.icloud.desktop
```

Чтение `~/Library/Mobile Documents/com~apple~CloudDocs/` во время проверки зависло и было прервано.

Риски для полноценной разработки в этой директории:

- синхронизация десятков тысяч файлов `node_modules` и `.next`;
- конфликты и повреждения `.git` при частых изменениях;
- ошибки I/O при Docker bind mount.

`~/Developer/Projects` находится вне iCloud. Там уже размещены `TandyrOpt` и `AI_Media_Studio`.

После подтверждения пользователя документация перенесена в `~/Developer/Projects/MebelCalc/docs`. Перемещение командой `mv` завершилось ошибкой `Resource deadlock avoided`, поэтому файлы были скопированы и сверены.

## 4. Инструменты

| Инструмент | Состояние |
|---|---|
| git | 2.39.5 (`/usr/bin/git`); `user.name` и `user.email` глобально не заданы |
| node / npm / pnpm / yarn / bun | отсутствуют на хосте |
| Homebrew | отсутствует |
| psql | отсутствует на хосте, доступен в контейнере PostgreSQL |
| make | `/usr/bin/make` |
| python3.12, uv | `~/.local/bin` |
| Google Chrome | установлен в `/Applications` |
| Playwright browsers | кэш на хосте отсутствует |
| Образ `node:22-alpine` | есть локально, Node 22.24.0, npm 10.9.9 |
| Образ `postgres:16.16-alpine` | есть локально |

Выбранный режим: весь Node-инструментарий запускается в контейнере `node:22-alpine` через Makefile. `node_modules` и кэш npm хранятся в Docker volumes. Для Playwright используется образ на базе Debian с Chromium, поскольку официальные браузеры Playwright не поддерживают Alpine.

## 5. Существующие сервисы и порты

| Проект | Контейнеры | Порты хоста |
|---|---|---|
| Services | auth, ai-gateway, ai-memory, audio-transcription, mailpit, postgres, valkey | 1025, 3001, 8000, 8001, 8025, 8083, 8090 |
| Night Drive (lightcrm) | frontend, backend, postgres | 3010, 8010, 127.0.0.1:5434 |
| TandyrOpt | frontend, backend, postgres, migrate | 3020, 8020, 127.0.0.1:5435 |
| AI_Media_Studio | frontend, backend, worker, postgres, valkey | 127.0.0.1:3030, 127.0.0.1:8030 |
| macOS / прочее | ControlCenter, Ollama | 5000, 7000, 11434 |

Хранилище Docker: образы 7.6 GB, volumes 2.2 GB, build cache 18.4 GB. Ничего не удалялось.

### Назначение портов MebelCalc

| Сервис | Порт контейнера | Порт хоста (dev) | Production | Лимит RAM |
|---|---|---|---|---|
| `mebelcalc-app` | 3000 | `127.0.0.1:3040` | за reverse proxy | 768 MiB |
| `mebelcalc-postgres` | 5432 | `127.0.0.1:5436` | не публикуется | 512 MiB |
| `mebelcalc-migrate` | — | — | — | 512 MiB |

Порты 3040 и 5436 проверены и свободны. Имя Compose-проекта задаётся явно: `name: mebelcalc`. Для `next dev` лимит приложения повышается до 1.5 GiB. Тестовый стенд использует отдельное имя проекта и не публикует порты на хост.

## 6. Существующий Auth Service

Работающий экземпляр запущен из `~/Developer/Services` в сети `services_net`, backend доступен на `127.0.0.1:8001`.

- `GET /.well-known/jwks.json` отвечает: RS256, `kid=services-local-key-1`.
- `iss=auth-service`, срок access token 900 с.
- Минимальная длина пароля 15 символов, требуется подтверждение email.

Особенности, влияющие на интеграцию:

1. `POST /v1/auth/token` принимает `project_slug` и кладёт его в `aud` без проверки членства в проекте.
2. `POST /v1/auth/refresh` всегда выпускает токен с `aud=auth-service`.
3. Повторное использование refresh token отзывает всё семейство токенов, поэтому параллельное обновление нужно сериализовать.
4. Лимиты по умолчанию: 30 входов с одного IP за 15 минут, 5 входов на аккаунт за 15 минут и 5 регистраций с одного IP в час. При проксировании через сервер MebelCalc все пользователи будут выглядеть как один IP. Auth Service умеет принимать `X-Forwarded-For` от адресов из `TRUSTED_PROXY_IPS`, но сейчас этот список пуст.
5. TypeScript SDK не опубликован в npm и хранит токены в памяти экземпляра, поэтому для серверной интеграции используется собственный адаптер на `jose`.

6. `POST /v1/auth/logout` требует действующий access token.
7. Из Docker-контейнера сервис доступен по `http://host.docker.internal:8001` и по `http://auth-backend:8000` в сети `services_net`.

Решения по интеграции описаны в `ARCHITECTURE.md`.

## 7. Проверка сборки и совместимости зависимостей

Проверка выполнялась во временных контейнерах `--rm`, файлы на хосте не создавались.

| Проверка | Результат |
|---|---|
| Доступ к npm registry | работает |
| Установка выбранного набора зависимостей | 628 пакетов, без конфликтов peer dependencies |
| `next build` минимального приложения с Tailwind и Lucide | успешно |
| `tsc --noEmit` | успешно |
| `vitest run` | успешно |
| Prisma 7.10.1: миграция, генерация клиента, запрос из Next.js | успешно |
| Корневой layout в `[locale]`, `src/proxy.ts`, next-intl, next-themes | успешно |
| Передача значения формы в памяти при смене `ru` → `kk` | успешно в браузере |
| ESLint, React Testing Library, zodResolver, QR PNG/SVG | успешно |
| Row Level Security под ролью без прав владельца | успешно |
| `npm audit` | 0 уязвимостей после overrides |
| `sharp` WebP | успешно |
| PostgreSQL 16.16 | запуск и запрос успешны |

### Выбранные версии

| Пакет | Версия | Примечание |
|---|---|---|
| next | 16.5.3 | |
| react, react-dom | 19.3.1 | |
| typescript | 6.0.3 | TypeScript 7 не поддерживается `eslint-config-next` и `typescript-eslint` (<6.1.0) |
| tailwindcss, @tailwindcss/postcss | 4.3.5 | |
| lucide-react | 1.96.0 | брендовых иконок нет; используются MessageCircle, Send, Camera |
| react-hook-form | 7.94.0 | |
| zod | 4.6.7 | |
| @hookform/resolvers | 7.0.37 | |
| next-themes | 0.4.6 | |
| next-intl | 4.17.5 | |
| prisma, @prisma/client, @prisma/adapter-pg | 7.10.1 | Prisma 8 — новая архитектура ORM; выбрана проверенная ветка 7 |
| pg | 8.23.1 | драйвер для `@prisma/adapter-pg` |
| server-only | 0.0.1 | запрет импорта серверного кода в клиент |
| jose | 6.3.1 | проверка JWT Auth Service |
| qrcode | 1.5.4 | локальная генерация QR |
| sharp | 0.35.6 | проверка и перекодирование изображений |
| vitest | 5.1.2 | |
| vite | 8.4.6 | |
| @vitejs/plugin-react | 6.4.0 | | |
| @testing-library/react | 16.3.3 | |
| @testing-library/dom | 10.4.2 | | |
| jsdom | 31.3.0 | |
| @playwright/test | 1.66.1 | |
| eslint-config-next | 16.5.3 | |
| eslint | 9.39.5 | ESLint 10 конфликтует с peer dependencies плагинов `eslint-config-next`; 9.x помечен как неподдерживаемый |

Зависимости Prisma CLI содержат уязвимые `effect` и `mysql2`. В `package.json` задаются overrides `effect@3.22.6` и `mysql2@3.27.0`; с ними `npm audit` чист, а команды Prisma работают. В production-образ приложения Prisma CLI не попадает.

Окончательные версии фиксируются в `package-lock.json` на Stage 1.

## 8. Принятые решения

1. Рабочее дерево проекта: `~/Developer/Projects/MebelCalc`.
2. Node.js запускается внутри Docker.
3. Git-коммиты после этапов не создаются. Поэтому в финальном аудите пункт о Git commit SHA будет отмечен как BLOCKED, если пользователь не разрешит коммит.
