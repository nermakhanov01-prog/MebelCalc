# Отчёт о выполненной работе: MebelCalc v1.0

**Дата:** 28 декабря 2026, UTC+5  
**Проект:** MebelCalc — мобильная веб-визитка и приём заявок для мебельных цехов  
**Рабочая директория:** `/Users/a/Developer/Projects/MebelCalc`  
**Указатель на Desktop:** `/Users/a/Desktop/Projects/Мебельщик/README.md`  
**Статус:** MVP собран и проверен на локальном стенде. Статус **Production Ready не присваивается**.

Git-коммиты не создавались: пользователь ранее отказался от stage-коммитов.

---

## 1. Исходная задача

Пользователь попросил:

1. Максимально тщательно проверить проект мебельного бизнеса и дать доказательства готовности к этапу MVP.
2. Исправить найденные ошибки.

Первичный аудит показал: к моменту проверки MVP ещё не был реализован. В репозитории были в основном документы Stage 0. После этого была выполнена реализация MebelCalc v1.0 и исправление ошибок, найденных при запуске и проверке.

---

## 2. Среда и ограничения

| Параметр | Значение |
|---|---|
| Хост | macOS, Node.js на хосте нет, инструменты запускаются в Docker |
| Приложение | `http://localhost:3040` |
| PostgreSQL | `127.0.0.1:5436` |
| Compose-проект | `mebelcalc` |
| Контейнеры | `mebelcalc-app`, `mebelcalc-postgres`, `mebelcalc-migrate` |
| Важно | Открывать именно `localhost`, не `127.0.0.1`: cookie и Origin привязаны к `localhost:3040` |

Существующие контейнеры, volumes и другие проекты не удалялись. Volumes `mebelcalc_*` не очищались.

Стек на момент отчёта:

- `mebelcalc-app` — Up, healthy, `127.0.0.1:3040`
- `mebelcalc-postgres` — Up, healthy, `127.0.0.1:5436`
- `GET /api/health/live` → `{"status":"live"}`
- `GET /api/health/ready` → `{"status":"ready"}`

Ранее `docker compose up -d --build` один раз завершился ошибкой: `mebelcalc-migrate` вышел с кодом 1, приложение не стартовало. Позже миграции применились успешно (`No pending migrations`, `RLS applied`), стек был поднят.

---

## 3. Что реализовано

Стек: Next.js 16.5.3 App Router, React 19.3.1, TypeScript strict, Tailwind 4.3.5, next-intl 4.17.5, Prisma 7.10.1, PostgreSQL 16.16.

### 3.1. Публичная визитка

- Маршруты `/ru/p/{slug}` и `/kk/p/{slug}`
- Демо-компании: `forma-mebel` (Алматы) и `astana-kitchen` (Астана)
- Шапка, оффер, контакты, портфолио, преимущества, процесс, отзывы, форма заявки
- Контейнер визитки до 440 px на desktop
- Светлая / тёмная / системная тема с сохранением после перезагрузки
- Переключение языка RU/KK
- WhatsApp, Telegram, телефон
- Политика обработки персональных данных
- SEO: title, description, canonical, Open Graph, Twitter Card, JSON-LD LocalBusiness

Проверенные ссылки Forma:

- WhatsApp: `https://wa.me/77001234567?text=...`
- Telegram: `https://t.me/forma_mebel`
- Телефон: `tel:+77001234567`

Проверенные ссылки Astana:

- WhatsApp: `https://wa.me/77007654321?text=...`
- Telegram: `https://t.me/astana_kitchen`
- Телефон: `tel:+77007654321`

### 3.2. Заявки

- Публичная форма: имя, телефон, согласие, дополнительные поля
- Маска телефона `+7 (700) 555-44-33`
- Honeypot, минимальное время заполнения, rate limit, идемпотентность
- После успешной отправки показывается номер заявки и ссылка WhatsApp с этим номером

В браузере создана заявка **#7** «Нурсултан Проверка», `+77005554433`, статус `NEW`.  
WhatsApp после успеха: `https://wa.me/77001234567?text=... #7`.

### 3.3. Административная панель

- Вход `/ru/admin/login`
- Dashboard, профиль, портфолио, заявки, аналитика, настройки, предпросмотр
- Платформенный раздел для `PLATFORM_ADMIN`
- Сохранение черновика профиля из UI: сообщение «Сохранено»
- QR PNG: HTTP 200
- Неавторизованный `/ru/admin` → 307 на `/ru/admin/login`

Демо-доступ только для development:

- `owner-forma@example.kz` / `DemoOwner_2026!`
- `owner-astana@example.kz` / `DemoOwner_2026!`
- `admin@example.kz` / `PlatformAdmin_2026!`

### 3.4. Безопасность и multi-tenant

- HttpOnly session cookie, SameSite=Lax
- CSRF: проверка Origin/Host
- Пароли scrypt
- RLS + `withTenant`
- Публичные endpoints заявок и событий
- CSP, nosniff, frame deny; предпросмотр черновика разрешён только same-origin

Проверено:

- Logout без Origin → `403 CSRF`
- Владелец Astana видит `0` заявок Forma
- Astana читает заявку Forma → `404 NOT_FOUND`
- Владелец Forma к `/admin/platform/tenants` → `403 FORBIDDEN`
- Platform admin видит `astana-kitchen` и `forma-mebel`, обе `ACTIVE`

### 3.5. Документы и инфраструктура

Добавлены или обновлены:

- `docs/ENVIRONMENT_GATE.md`, `ARCHITECTURE.md`, `UI_UX_SPECIFICATION.md`, `IMPLEMENTATION_PLAN.md`
- `docs/API_CONTRACT.md`, `docs/SECURITY.md`
- `README.md`, `Makefile`, Docker Compose для dev / test / prod
- Скрипты: `create-owner`, `reset-password`, `retention`, `backup.sh`, `restore.sh`, `refresh-demo-media.ts`

---

## 4. Исправленные ошибки

| Ошибка | Что сделано |
|---|---|
| MVP отсутствовал, были только документы Stage 0 | Реализованы публичная визитка, заявки, админка, tenant isolation, Docker-стек |
| Публичная страница падала с `ReferenceError: restored is not defined` | Состояние формы переведено на безопасное хранилище `sessionStorage` без чтения во время SSR |
| Hydration mismatch темы | Тема больше не берёт `localStorage` на первом клиентском рендере без согласования с сервером |
| Next.js error: `<script>` внутри клиентского `ThemeProvider` | FOUC-скрипт перенесён в server layout, тема управляется своим провайдером без client-script |
| Предпросмотр в редакторе блокировался `X-Frame-Options: DENY` | Для `/{locale}/admin/preview` разрешён same-origin iframe |
| Sticky CTA перекрывал кнопки оффера | Sticky показывается после того, как hero-кнопки уходят с экрана |
| Черновик формы терялся или затирался при переключении языка | Черновик и открытая форма сохраняются в `sessionStorage` |
| Демо-изображения были пустыми цветными пятнами | Пересобраны demo WebP с читаемыми подписями |
| Карточка заявки отдавала внутренние поля Prisma | `GET/PATCH /admin/leads/{id}` возвращает только нужные поля |
| Preview считал аналитику как публичные визиты | Для предпросмотра отключены tracking и отправка заявок |
| Админка на `127.0.0.1` не принимала cookie/Origin | В README зафиксировано: использовать `localhost:3040` |
| `revalidateTag` в Next 16 требовал второй аргумент | Вызов приведён к API Next 16 |
| Конверсия аналитики учитывала чужие сессии | Конверсия считается только по сессиям, которые смотрели визитку |

---

## 5. Доказательства проверки

Проверки выполнены 28 декабря 2026 на живом стенде `localhost:3040`.

### 5.1. Автоматические проверки

| Проверка | Результат |
|---|---|
| `npm run lint` | PASS |
| `npx tsc --noEmit` | PASS |
| Unit-тесты | **11/11 PASS** |
| Integration-тесты | **4/4 PASS** |

Integration покрывает:

- загрузку публичного профиля
- создание заявки и повтор по тому же `Idempotency-Key`
- изоляцию заявок двух компаний
- отказ неавторизованного доступа к `/api/v1/admin/leads` (`401`)

### 5.2. Ручная / браузерная проверка

| Сценарий | Результат |
|---|---|
| Открытие `/ru/p/forma-mebel` | PASS, без error overlay |
| Открытие `/ru/p/astana-kitchen` | PASS, без hydration overlay |
| Контейнер визитки ~440 px | PASS |
| Переключение KK | PASS, `/kk/p/forma-mebel` |
| Светлая тема сохраняется | PASS, `localStorage mebelcalc-theme=light` |
| Контакты WhatsApp / Telegram / телефон | PASS |
| Портфолио и галерея | PASS, открытие и Escape |
| Отправка заявки | PASS, заявка #7 |
| Вход владельца Forma | PASS, редирект на `/ru/admin` |
| Dashboard | PASS, видны визиты, сессии, заявки, конверсия |
| Сохранение профиля | PASS, «Сохранено» |
| iframe предпросмотра | PASS, внутри открывается черновик Forma |
| Список заявок | PASS, #1–#7 |

На момент последней сверки dashboard показывал:

- посещения: 44
- уникальные сессии: 2
- открытия формы: 4
- заявки: 7
- конверсия: 50.0%

Цифры живые и меняются при новых визитах и тестовых заявках.

---

## 6. Что ещё не закрыто

Эти пункты ТЗ **не подтверждены доказательствами**, поэтому проект нельзя считать Production Ready:

1. Lighthouse-замеры не выполнялись.
2. 23 сценария Playwright не написаны и не прогнаны.
3. Чистая production-сборка `docker-compose.prod.yml` не проверялась в этом цикле.
4. Backup/restore не запускались: restore разрушительный, volumes нельзя удалять без отдельного разрешения.
5. Юридическая проверка текстов согласия и хранения ПДн для Казахстана не проводилась.
6. Казахский перевод желательно вычитать носителем языка.
7. Нет Git commit SHA проверенной версии: коммиты не создавались по решению пользователя.
8. Каталог `audit/final/` из Stage 16 не собирался.

Дополнительно для локальной разработки:

- после обновления demo-media браузер может держать старые картинки из-за `Cache-Control: immutable`; помогает жёсткое обновление страницы
- `next-themes` больше не используется в `src/`, пакет пока остаётся в `package.json`

---

## 7. Как открыть результат

```bash
cd /Users/a/Developer/Projects/MebelCalc
make up
```

Затем:

- http://localhost:3040/ru/p/forma-mebel
- http://localhost:3040/ru/p/astana-kitchen
- http://localhost:3040/ru/admin/login

---

## 8. Итог

По запросу «исправь ошибки» проект переведён из состояния «только документы Stage 0» в работающий локальный MVP:

- две демо-визитки на RU/KK
- приём заявок в PostgreSQL
- админка владельца
- изоляция компаний
- базовые меры безопасности

Локальный стенд работает. Для заявления Production Ready нужны Lighthouse, Playwright, prod-сборка, backup/restore и юридическая проверка ПДн.
