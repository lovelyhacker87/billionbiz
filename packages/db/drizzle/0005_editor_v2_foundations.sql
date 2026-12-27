-- Additive Migration 0005: Visual Store Editor v2.0 Foundations
-- Adds store_theme_presets, store_media_assets, and store_preview_tokens.
-- Enforces ENABLE + FORCE ROW LEVEL SECURITY using app.current_tenant_id.

CREATE TABLE IF NOT EXISTS store_theme_presets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  scope text NOT NULL DEFAULT 'full',
  envelope_json jsonb NOT NULL,
  created_by_user_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS store_theme_presets_tenant_idx
  ON store_theme_presets (tenant_id, scope);

CREATE TABLE IF NOT EXISTS store_media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  r2_key text NOT NULL,
  cdn_url text NOT NULL,
  mime_type text NOT NULL,
  width integer,
  height integer,
  alt_text text NOT NULL DEFAULT '',
  bytes integer NOT NULL DEFAULT 0,
  uploaded_by_user_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS store_media_assets_tenant_r2_uidx
  ON store_media_assets (tenant_id, r2_key);
CREATE INDEX IF NOT EXISTS store_media_assets_tenant_idx
  ON store_media_assets (tenant_id, created_at);

CREATE TABLE IF NOT EXISTS store_preview_tokens (
  token_hash text PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_by_user_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS store_preview_tokens_tenant_idx
  ON store_preview_tokens (tenant_id, expires_at);

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'store_theme_presets',
    'store_media_assets',
    'store_preview_tokens'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I;', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I
       USING (tenant_id::text = current_setting(''app.current_tenant_id'', true))
       WITH CHECK (tenant_id::text = current_setting(''app.current_tenant_id'', true));',
      tbl
    );
  END LOOP;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'billionbiz_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      store_theme_presets,
      store_media_assets,
      store_preview_tokens
    TO billionbiz_app;
  END IF;
END $$;
