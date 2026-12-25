# BillionBiz One-Command Dev & Ops Shortcuts
# Install just: https://github.com/casey/just

set dotenv-load := false

default:
    @just --list

# Start local backing services (Postgres 17, Valkey, Meilisearch, MinIO, Mailpit)
infra:
    docker compose -f infra/docker/docker-compose.yml up -d

# Stop local backing services
infra-down:
    docker compose -f infra/docker/docker-compose.yml down

# Tail logs for local backing services
infra-logs:
    docker compose -f infra/docker/docker-compose.yml logs -f

# Run all apps in parallel with Turborepo TUI
dev:
    pnpm dev

# Push Drizzle schema to PostgreSQL
db-push:
    pnpm db:push

# Run Drizzle migrations
db-migrate:
    pnpm db:migrate

# Open Drizzle Studio
db-studio:
    pnpm db:studio

# Run Biome lint + format check, typecheck, and tests
check:
    pnpm lint && pnpm typecheck && pnpm test

# Run checkout concurrency load test (requires k6)
loadtest-checkout:
    k6 run infra/k6/checkout-concurrency.js
