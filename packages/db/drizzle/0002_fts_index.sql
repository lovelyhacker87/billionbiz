-- PostgreSQL 17 built-in Full-Text Search GIN index for Neon Free Tier V1
-- Replaces self-hosted Meilisearch while keeping queries strictly scoped by RLS tenant_id.
CREATE INDEX IF NOT EXISTS products_fts_gin_idx
  ON products
  USING gin (
    to_tsvector(
      'english',
      coalesce(title, '') || ' ' || coalesce(handle, '') || ' ' || coalesce(description_html, '')
    )
  );
