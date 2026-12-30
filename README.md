# MebelCalc v1.0

Мобильная веб-визитка и приём заявок для мебельных цехов.

Рабочая директория: `/Users/a/Developer/Projects/MebelCalc`

## Запуск

```bash
cp .env.example .env
make up
make seed
```

Откройте:

- http://localhost:3040/ru/p/forma-mebel
- http://localhost:3040/ru/p/astana-kitchen
- http://localhost:3040/ru/admin/login

Демо-доступ (только development):

- `owner-forma@example.kz` / `DemoOwner_2026!`
- `owner-astana@example.kz` / `DemoOwner_2026!`
- `admin@example.kz` / `PlatformAdmin_2026!`

Используйте `localhost`, не `127.0.0.1`: cookie и проверка Origin привязаны к `localhost:3040`.

## Команды

- `make up` — сборка и запуск development Compose
- `make seed` — демо-компании
- `make test` — unit-тесты
- `make down` — остановка без удаления volumes
- `make create-owner EMAIL=... PASSWORD=... SLUG=... NAME=...`
- `make reset-password EMAIL=... PASSWORD=...`
- `make retention` — обезличивание просроченных заявок
- `make backup` / `make restore DUMP=... MEDIA=...`

Production: `docker compose -f docker-compose.prod.yml up -d --build` с `.env.production`.
PostgreSQL в production наружу не публикуется.

Volumes `mebelcalc_*` не удалять без отдельного разрешения.
