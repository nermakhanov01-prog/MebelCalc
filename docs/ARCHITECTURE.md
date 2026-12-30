# Архитектура MebelCalc v1.0

## 1. Обзор

Модульный монолит на Next.js 16 (App Router). Один процесс обслуживает публичные веб-визитки, административную панель и REST API `/api/v1`. Данные хранятся в PostgreSQL 16, изображения — в постоянном файловом хранилище.

```mermaid
flowchart LR
  V[Посетитель] --> P[Публичная визитка<br/>Server Components]
  O[Владелец / менеджер] --> A[Админ-панель]
  P --> API[Route Handlers /api/v1]
  A --> API
  API --> S[Service layer]
  P --> S
  A --> S
  S --> R[Repositories]
  S --> AUTH[AuthProvider]
  S --> M[MediaStorage]
  R --> DB[(PostgreSQL)]
  M --> FS[(media volume)]
  AUTH -.опционально.-> AS[Auth Service]
```

## 2. Слои

| Слой | Расположение | Ответственность |
|---|---|---|
| Маршруты | `src/app` | Композиция страниц, HTTP-вход, коды ответов |
| Представление | `src/components` | Отображение и локальное UI-состояние |
| Фичи | `src/features` | Сценарии пользователя: клиентские контейнеры, хуки, API-клиенты |
| Сервисы | `src/server/services` | Бизнес-правила, права, транзакции |
| Репозитории | `src/server/repositories` | Доступ к данным с обязательным tenant-контекстом |
| Инфраструктура | `src/server/database`, `auth`, `storage`, `security` | БД, авторизация, файлы, лимиты |
| Общие контракты | `src/schemas`, `src/types`, `src/lib` | Zod-схемы и чистые функции для клиента и сервера |

Правила зависимостей:

- Клиентские компоненты не импортируют `src/server`. Каждый серверный модуль помечен `import "server-only"`, импорт дополнительно запрещён правилом ESLint. В Vitest `server-only` подменяется пустым модулем.
- Server Components вызывают сервисы напрямую, без HTTP-запроса к собственному API.
- Route Handler разбирает запрос, вызывает сервис и сериализует результат.
- Zod-схемы используются и в React Hook Form, и на сервере.

## 3. Модули

| Модуль | Сервис | UI / фича |
|---|---|---|
| Public Profile | `profile.service` | `features/public-profile`, `components/profile` |
| Branding | `branding.service` | `components/admin/branding` |
| Contact Links | `contacts.service` | `components/contacts`, `lib/contacts` |
| Portfolio | `portfolio.service` | `features/portfolio`, `components/portfolio` |
| Lead Capture | `lead-capture.service` | `features/lead-capture`, `components/leads` |
| Lead Management | `lead-management.service` | `features/lead-management`, `components/admin/leads` |
| Theme Management | — | `components/theme` |
| Tenant Management | `tenant.service` | `components/admin/platform` |
| Authentication | `server/auth` | `components/admin/auth` |
| Analytics | `analytics.service` | `features/analytics` |
| Localization | — | `src/i18n`, `src/locales` |
| Administration | `admin.service`, `audit.service` | `components/admin` |

## 4. Изменения структуры проекта относительно ТЗ

| Изменение | Обоснование |
|---|---|
| `src/app/[locale]/layout.tsx` становится корневым layout | Атрибут `lang` на `<html>` должен соответствовать локали. Отдельный `src/app/layout.tsx` не создаётся; корень `/` перенаправляется на локаль по умолчанию |
| `src/app/[locale]/[...rest]/page.tsx` и `not-found.tsx` | Локализованная страница 404. В Next.js 16.5 её HTML дорисовывается на клиенте; поведение перепроверяется на Stage 1 |
| `src/app/media/[key]/route.ts` | Отдача изображений |
| `prisma.config.ts` | Обязательная конфигурация Prisma 7 |
| `src/proxy.ts` | В Next.js 16 middleware называется proxy; маршрутизация локалей и CSP nonce. `api` и `media` исключены из matcher |
| `src/server/storage`, `src/server/security` | Отдельные места для файлов, rate limit, CSRF, идемпотентности |
| `src/i18n` | Конфигурация next-intl |
| `features/lead-management`, `features/admin-profile` | Клиентская логика админ-панели |
| `scripts/`, `Makefile` | Команды запуска, миграций, seed, тестов, бэкапа |
| `docker-compose.prod.yml`, `docker-compose.test.yml` | Раздельные конфигурации окружений |

## 5. Модель данных

Все первичные ключи — UUID. Время хранится в `timestamptz` (UTC).

```mermaid
erDiagram
  tenants ||--o{ tenant_memberships : has
  users ||--o{ tenant_memberships : has
  tenants ||--|| business_profiles : owns
  business_profiles ||--|| profile_drafts : draft
  business_profiles ||--o{ profile_versions : versions
  business_profiles ||--|| branding_settings : branding
  business_profiles ||--o{ contact_links : contacts
  business_profiles ||--o{ profile_sections : sections
  tenants ||--o{ portfolio_categories : categories
  portfolio_categories ||--o{ portfolio_items : items
  portfolio_items ||--o{ portfolio_images : images
  tenants ||--o{ leads : leads
  leads ||--o{ lead_status_history : history
  leads ||--o{ lead_notes : notes
  leads ||--o{ lead_followups : followups
  tenants ||--o{ analytics_events : events
  tenants ||--o{ audit_logs : audit
  tenants ||--o{ media_assets : media
```

### Основные таблицы

| Таблица | Ключевые поля и ограничения |
|---|---|
| `tenants` | `slug` UNIQUE, `status` (ACTIVE, DISABLED, ARCHIVED), `lead_retention_days`, `lead_counter`, `timezone`, `is_demo` |
| `users` | `email` UNIQUE, `password_hash` nullable, `external_subject` UNIQUE nullable, `is_platform_admin` |
| `sessions` | `token_hash` UNIQUE, `user_id`, `active_tenant_id`, `csrf_secret`, `expires_at`, `absolute_expires_at`, `revoked_at`, зашифрованные внешние токены |
| `tenant_memberships` | UNIQUE(`tenant_id`, `user_id`), `role` OWNER/MANAGER, `permissions`, `display_name`, `archived_at` |
| `business_profiles` | `tenant_id` UNIQUE, `is_public`, `published_version_id`, `default_locale` |
| `profile_drafts` | `profile_id` UNIQUE, `content` JSONB, `schema_version`, `revision` для оптимистической блокировки |
| `profile_versions` | UNIQUE(`profile_id`, `version`), неизменяемый `snapshot` JSONB, `schema_version`, `published_by`, `published_at` |
| `branding_settings` | `accent_color`, `default_theme`, `logo_shape`, `logo_media_id` |
| `contact_links` | `type`, `value`, локализованные подписи, `sort_order`, `enabled` |
| `profile_sections` | UNIQUE(`profile_id`, `type`), `enabled`, `sort_order`, `content` JSONB |
| `portfolio_categories` | UNIQUE(`tenant_id`, `key`), локализованное название, `sort_order`, `archived_at` |
| `portfolio_items` | категория, тексты, материал, размеры, цена от/до, валюта, срок, `is_demo`, `archived_at` |
| `portfolio_images` | `media_id`, `sort_order`, alt |
| `media_assets` | `storage_key`, MIME, размеры, `sha256`, список вариантов, `archived_at` |
| `leads` | номер заявки, `intent` QUOTE/MEASUREMENT, имя, телефон E.164, `category_key` и снимок названия категории, `portfolio_item_id` и снимок названия проекта, комментарий, бюджет, размеры, дата замера, UTM, referrer, `session_id`, локаль, статус, менеджер, `consent_at`, `consent_version`, `idempotency_key`, `request_hash`, `anonymized_at` |
| `lead_status_history` | `from_status`, `to_status`, `actor_id`, `created_at` |
| `lead_notes` | `author_id`, текст |
| `lead_followups` | `due_at`, `assignee_id`, `completed_at` |
| `analytics_events` | `type`, `session_id`, UTM, referrer, `device`, `category_key`, `portfolio_item_id`, `occurred_at` |
| `audit_logs` | `actor_id`, `action`, `entity`, `entity_id`, метаданные без ПДн |
| `rate_limit_buckets` | `key`, `window_start`, `count` |

Дополнительные таблицы `users`, `sessions`, `media_assets`, `rate_limit_buckets` нужны для автономной авторизации, безопасного хранения изображений и устойчивого rate limit.

Преимущества, этапы работы и отзывы хранятся в `profile_sections.content` и проверяются отдельной Zod-схемой для каждого типа секции.

### Индексы и ограничения

- `leads (tenant_id, created_at DESC)`, `leads (tenant_id, status)`, UNIQUE `leads (tenant_id, idempotency_key)`, UNIQUE `leads (tenant_id, number)`.
- `analytics_events (tenant_id, type, occurred_at)`, `analytics_events (tenant_id, session_id)`.
- `portfolio_items (tenant_id, category_id, sort_order)`.
- Составные внешние ключи `(tenant_id, id)` не позволяют связать заявку с проектом или менеджером другой компании.
- Номер заявки выдаётся атомарным увеличением `tenants.lead_counter` в той же транзакции.
- `profile_versions` защищена триггером от UPDATE и DELETE.

### Локализованный контент компании

Тексты компании хранятся как `{ ru: string, kk?: string }`. Если перевода нет, используется язык компании по умолчанию.

### Срок хранения ПДн

`tenants.lead_retention_days` настраивается владельцем. Команда `make retention` обезличивает просроченные заявки, удаляет их заметки и follow-up, очищает устаревшие `rate_limit_buckets` и сессии. В production она запускается по расписанию. События аналитики хранятся ограниченный срок, заданный в конфигурации.

## 6. Черновик и публикация

1. Владелец редактирует `profile_drafts.content` через `PATCH /api/v1/admin/profile` с указанием `revision`. При несовпадении `revision` возвращается 409.
2. Портфолио редактируется в рабочих таблицах `portfolio_*`. Любое изменение портфолио также увеличивает `revision` черновика.
3. Предпросмотр рендерит черновик теми же компонентами, что и публичная страница.
4. `POST /api/v1/admin/profile/publish` принимает ожидаемую `revision` и в одной транзакции с блокировкой строки профиля:
   - валидирует полный черновик и портфолио;
   - проверяет, что все изображения принадлежат этой компании;
   - обновляет `branding_settings`, `contact_links`, `profile_sections`;
   - создаёт новую `profile_versions` со снимком профиля и портфолио;
   - переключает `published_version_id`;
   - пишет `audit_logs`.
5. После коммита инвалидируется кэш с тегом `profile:{slug}`.

Публичная страница читает только опубликованный снимок. Изменения черновика и рабочего портфолио на неё не влияют. Восстановление версии копирует её содержимое в черновик и рабочие таблицы портфолио; проекты, которых нет в версии, архивируются.

Снимок хранит оба языка. `PublicProfileConfig` собирается для запрошенной локали и содержит только публичные поля.

## 7. Multi-tenant и права

### Определение компании

- Публичные запросы: компания определяется по `slug` из URL. Отключённый или неопубликованный профиль возвращает 404.
- `TenantContext` для публичного запроса создаётся только после поиска опубликованного профиля по slug.
- Административные запросы: `tenant_id` берётся из серверной сессии и проверяется по `tenant_memberships`. Значение из тела или query не принимается.
- Переключение активной компании — отдельный endpoint, проверяющий членство.

### Изоляция

1. Репозитории принимают `TenantContext`, который создаётся только в `server/auth`.
2. Каждый запрос фильтруется по `tenant_id`.
3. Составные внешние ключи.
4. PostgreSQL Row Level Security: приложение работает под ролью `mebelcalc_app` без прав владельца таблиц и без `BYPASSRLS`. Политики используют `FORCE ROW LEVEL SECURITY`. `app.tenant_id` выставляется через `set_config(..., true)` внутри транзакции `withTenant`. Без контекста строки недоступны. Миграции выполняются отдельной ролью `mebelcalc_owner`.
   - Поиск компании по slug и чтение членств пользователя при входе выполняются через узкие функции `SECURITY DEFINER` с фиксированным `search_path`.
   - `users`, `sessions` и `rate_limit_buckets` — платформенные таблицы, доступ к ним есть только у соответствующих сервисов.
5. Чужой ресурс возвращает 404.

### RBAC

| Действие | PLATFORM_ADMIN | OWNER | MANAGER |
|---|---|---|---|
| Создание и отключение компаний | да | нет | нет |
| Просмотр заявок чужих компаний | нет | нет | нет |
| Редактирование и публикация профиля | нет | да | нет |
| Портфолио | нет | да | нет |
| Просмотр и обработка заявок | нет | да | да |
| Назначение менеджера | нет | да | по праву |
| Экспорт заявок | нет | да | по праву |
| Аналитика | нет | да | по праву |
| Управление сотрудниками | нет | да | нет |

PLATFORM_ADMIN управляет платформой и не получает автоматического доступа к персональным данным заявок.

### Slug

`^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$`, без двойных дефисов. Зарезервированы `admin`, `api`, `p`, `ru`, `kk`, `login`, `preview`, `static`, `media`, `health` и другие служебные слова. После первой публикации slug меняет только PLATFORM_ADMIN, поскольку смена ломает напечатанные QR-коды.

### Подключение компании

Компания и её владелец создаются PLATFORM_ADMIN в разделе платформы или командой `make create-owner`. Новая компания получает стандартные категории портфолио и пустой черновик. Публичная саморегистрация в v1 не предусмотрена.

## 8. Авторизация

```ts
interface AuthProvider {
  authenticate(input: Credentials): Promise<AuthenticatedIdentity>;
  revalidate?(session: StoredSession): Promise<void>;
  logout?(session: StoredSession): Promise<void>;
}
```

Режим выбирается переменной `AUTH_MODE`: `local` (по умолчанию) или `auth_service`.

После успешной проверки MebelCalc создаёт собственную серверную сессию. В браузер уходит только случайный идентификатор в cookie `HttpOnly; SameSite=Lax; Secure` (в production). В БД хранится SHA-256 этого идентификатора. Сессия имеет скользящий и абсолютный срок жизни. При отключении пользователя или членства доступ прекращается на следующем запросе.

**local.** Пароли хешируются scrypt из `node:crypto` с параметрами, сохранёнными в строке хеша. Минимальная длина пароля 12 символов. Учётные записи создаются через CLI `make create-owner` или владельцем компании для менеджеров. Сброс пароля выполняется командой `make reset-password`. Вход ограничен по IP и по аккаунту.

**auth_service.**

1. Сервер вызывает `POST /v1/auth/token` с `project_slug=auth-service`.
2. Access token проверяется через JWKS: только RS256, `iss`, `aud`, `exp`, обязательные `sub`, `sid`, `jti`.
3. `sub` сопоставляется с `users.external_subject`. Пользователь без членства в MebelCalc не получает доступа. Роли определяются в `tenant_memberships`.
4. Внешние токены хранятся зашифрованными AES-256-GCM в `sessions`.
5. Не реже одного раза за срок жизни access token сессия подтверждается через `POST /v1/auth/refresh`. Обновление выполняется под `SELECT ... FOR UPDATE` строки сессии; ожидающий запрос использует уже обновлённый токен.
6. При выходе вызывается `POST /v1/auth/logout` с действующим access token.

`aud=auth-service` выбран потому, что текущий Auth Service при refresh всегда возвращает именно это значение, а `project_slug` при входе не проверяет. Изоляция доступа обеспечивается членством в MebelCalc.

Ограничение: лимиты Auth Service по IP будут общими для всех пользователей MebelCalc. До production-интеграции адрес MebelCalc нужно добавить в `TRUSTED_PROXY_IPS` Auth Service, после чего адаптер передаёт реальный IP клиента в `X-Forwarded-For`.

## 9. Приём заявки

```mermaid
sequenceDiagram
  participant B as Браузер
  participant H as Route Handler
  participant S as LeadCaptureService
  participant D as PostgreSQL
  B->>H: POST /public/{slug}/leads + Idempotency-Key
  H->>S: валидированный ввод
  S->>D: профиль по slug
  S->>D: поиск idempotency key
  S->>D: rate limit
  S->>D: INSERT lead + history + event
  S-->>B: 201 { id, number }
```

- Idempotency key — UUID, созданный на клиенте. При повторе с теми же данными ключ сохраняется. Если пользователь изменил данные после ошибки, создаётся новый ключ.
- Повтор с тем же ключом и тем же содержимым возвращает исходную заявку с кодом 200. Тот же ключ с другим содержимым — 409.
- `request_hash` вычисляется от нормализованных полей.
- Проверка идемпотентности выполняется до списания rate limit, чтобы сетевой повтор не блокировал пользователя.
- Гонка двух одинаковых запросов разрешается уникальным индексом.
- `portfolio_item_id` и категория проверяются по опубликованному снимку этой компании.
- Защита от спама: honeypot-поле, минимальное время заполнения, лимиты по IP, по телефону и по компании. Ключи лимитов хранят HMAC от IP и телефона.
- Rate limit реализован атомарным `INSERT ... ON CONFLICT DO UPDATE` в `rate_limit_buckets`.
- Согласие фиксируется временем и версией текста политики.
- Событие `lead_submitted` записывает сервер в той же транзакции. Клиент не может его подделать.

### Переходы статусов

| Из | В |
|---|---|
| NEW | CONTACTED, MEASUREMENT_SCHEDULED, LOST |
| CONTACTED | MEASUREMENT_SCHEDULED, QUOTE_PREPARED, LOST |
| MEASUREMENT_SCHEDULED | CONTACTED, QUOTE_PREPARED, LOST |
| QUOTE_PREPARED | NEGOTIATION, CONTRACT_SIGNED, LOST |
| NEGOTIATION | QUOTE_PREPARED, CONTRACT_SIGNED, LOST |
| CONTRACT_SIGNED | — |
| LOST | CONTACTED |

## 10. Контактные ссылки

- `normalizePhone` приводит `8XXXXXXXXXX`, `7XXXXXXXXXX`, `+7 ...` и 10-значный номер к `+7XXXXXXXXXX`. Допускаются номера зоны +7, начинающиеся с 3, 4, 6, 7, 8 или 9 после кода страны.
- Имя: 2–100 символов после схлопывания пробелов; буквы Unicode, пробел, дефис и апостроф.
- `buildWhatsAppUrl(phone, message)` собирает строку `https://wa.me/{digits}?text={encodeURIComponent(message)}`. Хост фиксирован константой, номер состоит только из цифр.
- `buildTelegramUrl(username)` убирает ведущий `@`, допускает `^[A-Za-z][A-Za-z0-9_]{3,30}[A-Za-z0-9]$` без двойного подчёркивания и использует хост `t.me`.
- Instagram: username валидируется, URL строится на фиксированном хосте.
- `EXTERNAL_URL` и `CATALOG`: только `https:`, без учётных данных в URL, без localhost и IP-адресов.
- `PORTFOLIO` прокручивает к портфолио и скрывается, если портфолио пусто или отключено. `LEAD_FORM` открывает форму.
- `PHONE` использует `tel:+7...`.
- Шаблоны WhatsApp поддерживают только плейсхолдеры `{project}`, `{category}`, `{leadNumber}`.
- Передача данных в Telegram-бот через start payload в v1 не реализуется; точка расширения предусмотрена в `lib/contacts`.

## 11. Изображения

- Интерфейс `MediaStorage` с реализацией на локальном volume; S3-совместимое хранилище подключается позже.
- Лимит загрузки 8 MiB. Разрешены JPEG, PNG, WebP. SVG запрещён.
- Проверяются сигнатура файла и результат декодирования `sharp`, ограничивается число пикселей.
- Изображение перекодируется в WebP, EXIF удаляется, имя файла — UUID.
- При загрузке создаются варианты шириной 320, 640, 960 и 1440 px.
- Отдача через `/media/{key}` с `Cache-Control: immutable` и `X-Content-Type-Options: nosniff`. Ключ проверяется по строгому шаблону, выход за пределы каталога невозможен.
- На странице используется `next/image` с собственным loader, который выбирает готовый вариант, и атрибутом `sizes`.
- Изображения черновика доступны по неугадываемому UUID. Файлы, на которые ссылается хотя бы одна версия профиля, не удаляются.
- Для Open Graph создаётся JPEG 1200×630.

## 12. Кэш и производительность

- Опубликованный снимок кэшируется через `unstable_cache` с тегом `profile:{slug}` и ограниченным временем жизни.
- Инвалидация выполняется `revalidateTag(tag, { expire: 0 })` после публикации, отключения профиля и смены slug.
- Страница рендерится динамически из-за CSP nonce, а данные берутся из кэша.
- Кэш рассчитан на один экземпляр приложения. Для нескольких экземпляров потребуется общий cache handler.
- Публичная страница — Server Components; клиентские острова: тема, язык, портфолио, форма, аналитика, StickyCTA.
- Форма в Bottom Sheet и галерея загружаются динамически.
- Анимации на CSS. Motion не подключается к публичной странице ради экономии JS.
- Шрифты подключаются через `next/font/local` с поддержкой кириллицы и казахских букв.

## 13. Локализация

- next-intl, локали `ru` и `kk`, префикс в URL обязателен. Автоматическое определение языка браузера и cookie `NEXT_LOCALE` отключены, чтобы `/` предсказуемо вёл на `/ru`.
- Словари `src/locales/ru.json` и `kk.json`; тест проверяет совпадение ключей.
- Ошибки API возвращаются кодами и переводятся на клиенте.
- Сохранение формы при смене языка: значения формы, idempotency key и состояние открытого окна передаются через модульное хранилище в оперативной памяти на время клиентского перехода. После восстановления хранилище очищается. В `localStorage` и `sessionStorage` персональные данные не записываются.
- Query-параметры UTM сохраняются при смене языка.

## 14. Аналитика

- Собственный сбор событий, без сторонних сервисов.
- `session_id` — случайный UUID в `sessionStorage`.
- Схема события строгая: неизвестные поля отклоняются, чтобы имя и телефон не попали в аналитику.
- Referrer сокращается до origin.
- Отправка через `navigator.sendBeacon` с fallback на `fetch keepalive`.
- `profile_viewed` отправляется один раз за загрузку страницы.
- Посещения — число `profile_viewed`. Уникальные сессии — число различных `session_id`.
- Конверсия = число сессий с заявкой / число уникальных сессий за период. Клики мессенджеров считаются отдельно.
- Предпросмотр в админке события не отправляет.
- Известные боты отфильтровываются по User-Agent.

## 15. Безопасность

| Угроза | Мера |
|---|---|
| CSRF | Проверка `Origin`/`Sec-Fetch-Site` и CSRF-токен, привязанный к сессии, для изменяющих запросов админки и входа |
| XSS | Только текст, React-экранирование, CSP с nonce, запрет HTML в описаниях. JSON-LD экранирует `<` |
| SQL injection | Prisma и параметризованные запросы |
| IDOR | Tenant-контекст и составные ключи |
| Open redirect | Только относительные внутренние пути из allowlist |
| CSS injection | Брендинг — только `#RRGGBB` и перечисления |
| CSV injection | Префикс `'` для ячеек, начинающихся с `=`, `+`, `-`, `@`, табуляции или возврата каретки |
| Перегрузка | Чтение тела запроса с жёстким лимитом байт, лимиты длины полей и rate limit |
| Утечка ПДн | Структурированные логи с маскированием телефона, имени и email |
| Неверная конфигурация | Валидация env через Zod в `instrumentation.ts`, fail-fast в production. Сборка образа не требует секретов |
| Демо-данные в production | Seed отказывается работать в production |
| Clickjacking | `frame-ancestors 'none'`; предпросмотр рендерится в той же странице |

IP клиента берётся из заголовка только при настроенном доверенном proxy.

## 16. API

Все ответы об ошибках имеют формат:

```json
{ "error": { "code": "VALIDATION_ERROR", "fields": { "phone": "PHONE_INVALID" } } }
```

Помимо endpoints из ТЗ потребуются:

| Endpoint | Назначение |
|---|---|
| `POST /api/v1/auth/login`, `logout` | Сессия |
| `GET /api/v1/auth/me` | Текущий пользователь и права |
| `POST /api/v1/admin/session/tenant` | Смена активной компании |
| `GET/PATCH /api/v1/admin/settings` | Настройки компании |
| `POST /api/v1/admin/profile/versions/{id}/restore` | Восстановление версии в черновик |
| `POST /api/v1/admin/media` | Загрузка изображений |
| `GET/POST/PATCH /api/v1/admin/portfolio/categories` | Категории |
| `POST /api/v1/admin/leads/{id}/notes` | Заметки |
| `GET /api/v1/admin/leads/export` | CSV |
| `GET /api/v1/admin/profile/versions` | История публикаций |
| `GET /api/v1/admin/qr?format=png\|svg` | QR-код |
| `GET/POST/PATCH /api/v1/admin/members` | Сотрудники |
| `GET/POST/PATCH /api/v1/platform/tenants` | Управление платформой |

Архивация портфолио выполняется через `PATCH` с признаком архивации. Полный контракт оформляется в `docs/API_CONTRACT.md` по мере появления endpoints.

## 17. Docker

- Multi-stage Dockerfile, Next.js `output: "standalone"`, запуск `node server.js` от пользователя `node`.
- `docker-compose.yml` — разработка; `docker-compose.prod.yml` — production; `docker-compose.test.yml` — изолированные тесты.
- Volumes: `mebelcalc_pgdata`, `mebelcalc_media`.
- Отдельный одноразовый сервис `mebelcalc-migrate` со своей стадией сборки, содержащей Prisma CLI.
- Роли БД создаются init-скриптом PostgreSQL.
- Healthchecks: `/api/health/live`, `/api/health/ready`, `pg_isready`.
- Graceful shutdown по SIGTERM с закрытием соединений БД.
- Бэкап включает дамп БД и архив медиа. Восстановление по умолчанию идёт в новую базу и новый каталог.
- Публичный адрес для canonical, Open Graph и QR берётся из `APP_PUBLIC_URL`.

## 18. Расширение

Будущие модули (калькулятор, коммерческие предложения, CRM, календарь замеров, отслеживание заказов) добавляются как новые сервисы и таблицы с `tenant_id`. Точки интеграции:

- доменные события внутри сервисов (`lead.created`, `lead.status_changed`);
- `lead_followups` как основа календаря;
- тип секции профиля как расширяемое перечисление;
- действие CTA-кнопки как перечисление, куда можно добавить `CALCULATOR`.
