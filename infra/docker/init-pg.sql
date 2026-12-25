-- Bootstrap extensions and non-superuser RLS-enforced app role for PostgreSQL 17
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "citext";

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'billionbiz_app') THEN
    CREATE ROLE billionbiz_app NOINHERIT LOGIN PASSWORD 'billionbiz_app_pass';
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO billionbiz_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO billionbiz_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO billionbiz_app;
