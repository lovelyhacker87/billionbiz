-- PostgreSQL Row-Level Security (RLS) policy template for multi-tenant tables.
-- Run after initial Drizzle migration so every tenant-scoped query enforces
-- app.current_store_id even if an application query omits a WHERE clause.

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'store_domains',
    'integration_connections',
    'store_themes',
    'store_pages',
    'store_releases',
    'products',
    'product_variants',
    'collections',
    'customers',
    'discounts',
    'orders'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (store_id = current_setting(''app.current_store_id'', true)) WITH CHECK (store_id = current_setting(''app.current_store_id'', true))',
      tbl
    );
  END LOOP;
END $$;
