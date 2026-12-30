# API contract MebelCalc v1.0

Базовый префикс: `/api/v1`. Ошибки: `{ "error": { "code": string, "fields"?: object } }`.

## Публичные

| Метод | Путь | Назначение |
|---|---|---|
| GET | `/public/{slug}/profile?locale=ru\|kk` | Опубликованный профиль |
| GET | `/public/{slug}/portfolio?locale=ru\|kk` | Категории и проекты |
| POST | `/public/{slug}/leads` | Создание заявки, заголовок `Idempotency-Key` |
| POST | `/public/{slug}/events` | События воронки |

Повтор заявки с тем же ключом и тем же телом возвращает `200` и тот же `id`. Другое тело — `409`.

## Авторизация

| Метод | Путь | Назначение |
|---|---|---|
| POST | `/auth/login` | Сессия в HttpOnly cookie |
| POST | `/auth/logout` | Отзыв сессии |
| GET | `/auth/me` | Текущий пользователь |

Изменяющие запросы проверяют `Origin` / `Host`.

## Админка

| Метод | Путь | Роль |
|---|---|---|
| GET/PATCH | `/admin/profile` | OWNER |
| POST | `/admin/profile/publish` | OWNER |
| GET/POST | `/admin/portfolio` | OWNER |
| PATCH | `/admin/portfolio/{id}` | OWNER |
| POST | `/admin/media` | OWNER, multipart `file` |
| GET | `/admin/leads` | OWNER, MANAGER |
| GET | `/admin/leads/export` | OWNER, MANAGER |
| GET/PATCH | `/admin/leads/{id}` | OWNER, MANAGER |
| GET | `/admin/analytics` | OWNER, MANAGER |
| GET/PATCH | `/admin/settings` | OWNER |
| POST | `/admin/members` | OWNER |
| GET | `/admin/qr?format=png\|svg` | OWNER |
| GET/POST/PATCH | `/admin/platform/tenants` | PLATFORM_ADMIN |

Tenant ID берётся только из серверной сессии.

## Система

- `GET /api/health/live`
- `GET /api/health/ready`
- `GET /media/{key}`
