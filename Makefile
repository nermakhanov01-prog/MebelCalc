COMPOSE=docker compose
APP=$(COMPOSE) exec mebelcalc-app

.PHONY: up down logs migrate seed test test-e2e lint typecheck create-owner reset-password retention backup restore

up:
	$(COMPOSE) up -d --build

down:
	$(COMPOSE) down

logs:
	$(COMPOSE) logs -f mebelcalc-app

migrate:
	$(COMPOSE) run --rm mebelcalc-migrate

seed:
	$(APP) npm run db:seed

test:
	$(APP) npm test
	$(APP) npm run test:integration

lint:
	$(APP) npm run lint

typecheck:
	$(APP) npm run typecheck

create-owner:
	$(APP) npm run create-owner -- --email "$(EMAIL)" --password "$(PASSWORD)" --slug "$(SLUG)" --name "$(NAME)"

reset-password:
	$(APP) npm run reset-password -- --email "$(EMAIL)" --password "$(PASSWORD)"

retention:
	$(APP) npm run retention

backup:
	./scripts/backup.sh

restore:
	./scripts/restore.sh "$(DUMP)" "$(MEDIA)"
