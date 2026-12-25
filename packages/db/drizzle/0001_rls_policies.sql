-- Enforce strict PostgreSQL Row-Level Security on every tenant-owned table.
-- Connect application traffic using a non-superuser role (e.g., `billionbiz_app`)
-- so RLS policies are ALWAYS enforced (never bypassed).

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'organization_members',
    'store_domains',
    'store_projects',
    'store_releases',
    'collections',
    'products',
    'product_variants',
    'customers',
    'discounts',
    'orders',
    'order_items',
    'store_payment_providers',
    'store_subscribers',
    'webhooks',
    'webhook_deliveries',
    'audit_logs'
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
