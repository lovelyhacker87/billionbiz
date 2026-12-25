set dotenv-load

# Start all local databases, dual Valkey, Meilisearch, MinIO & Mailpit
infra:
  docker compose -f infra/docker-compose.yml --profile dev up -d

# Stop local infrastructure
infra-down:
  docker compose -f infra/docker-compose.yml --profile dev down

# Tail logs for local infrastructure
infra-logs:
  docker compose -f infra/docker-compose.yml --profile dev logs -f

# Run all 5 BillionBiz apps concurrently via Turborepo
dev:
  pnpm turbo run dev --concurrency=10

# Push Drizzle migrations + apply PostgreSQL RLS policies
db-migrate:
  pnpm --filter @billionbiz/db db:migrate

# Seed SaaS plans (starter, growth, scale)
db-seed:
  pnpm --filter @billionbiz/db db:seed

# Open Drizzle Studio
db-studio:
  pnpm --filter @billionbiz/db db:studio

# Run Biome lint, TypeScript strict check, and unit/integration tests
check:
  pnpm turbo run typecheck lint test
