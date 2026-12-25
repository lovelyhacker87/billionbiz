-- Additive Migration 0004: Phases 2, 3 & 4 (Reservations, Shipping, GST, Returns, Analytics, Reviews, Notifications)
-- Preserves all existing live data. Enforces ENABLE + FORCE ROW LEVEL SECURITY on every new tenant table.

-- Additive columns on existing tables
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS hsn_code text,
  ADD COLUMN IF NOT EXISTS tax_rate integer NOT NULL DEFAULT 18,
  ADD COLUMN IF NOT EXISTS weight_grams integer NOT NULL DEFAULT 500;

ALTER TABLE product_variants
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS weight_grams integer,
  ADD COLUMN IF NOT EXISTS cost_minor integer;

ALTER TABLE discounts
  ADD COLUMN IF NOT EXISTS per_customer_limit integer;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS cgst_minor integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst_minor integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst_minor integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tax_inclusive boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS gst_snapshot_json jsonb,
  ADD COLUMN IF NOT EXISTS shiprocket_order_id text,
  ADD COLUMN IF NOT EXISTS shiprocket_shipment_id text,
  ADD COLUMN IF NOT EXISTS refunded_minor integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_high_risk_cod boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cod_verified_at timestamptz;

ALTER TABLE store_projects
  ADD COLUMN IF NOT EXISTS checkout_settings_json jsonb NOT NULL DEFAULT '{"codOtpEnabled":false,"codOtpThresholdMinor":200000,"highRiskAutoFlag":true}'::jsonb;

-- 1. Soft inventory reservations (10-minute HELD locks)
CREATE TABLE IF NOT EXISTS inventory_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  checkout_session_id uuid,
  quantity integer NOT NULL,
  status text NOT NULL DEFAULT 'HELD', -- HELD | COMMITTED | RELEASED
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS inv_res_tenant_variant_idx ON inventory_reservations (tenant_id, variant_id, status);
CREATE INDEX IF NOT EXISTS inv_res_expires_idx ON inventory_reservations (expires_at) WHERE status = 'HELD';

-- 2. Shipping zones & rates
CREATE TABLE IF NOT EXISTS shipping_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  countries_json jsonb NOT NULL DEFAULT '["IN"]'::jsonb,
  states_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shipping_zones_tenant_idx ON shipping_zones (tenant_id);

CREATE TABLE IF NOT EXISTS shipping_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  zone_id uuid NOT NULL REFERENCES shipping_zones(id) ON DELETE CASCADE,
  name text NOT NULL,
  type text NOT NULL DEFAULT 'FLAT', -- FLAT | FREE_ABOVE | WEIGHT
  amount_minor integer NOT NULL DEFAULT 0,
  free_above_minor integer,
  min_weight_grams integer,
  max_weight_grams integer,
  estimated_days text NOT NULL DEFAULT '3-5 business days',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shipping_rates_tenant_zone_idx ON shipping_rates (tenant_id, zone_id);

-- 3. Checkout sessions (abandoned checkout recovery)
CREATE TABLE IF NOT EXISTS checkout_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  email text,
  phone text,
  cart_snapshot_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  shipping_address_json jsonb,
  recovery_token text NOT NULL UNIQUE,
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  abandoned_email_sent_at timestamptz,
  status text NOT NULL DEFAULT 'OPEN', -- OPEN | COMPLETED | ABANDONED | EXPIRED
  expires_at timestamptz NOT NULL DEFAULT (now() + INTERVAL '7 days'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS checkout_sessions_tenant_idx ON checkout_sessions (tenant_id, status);

-- 4. Returns / RMA requests
CREATE TABLE IF NOT EXISTS return_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  order_number text NOT NULL,
  customer_email text NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'REQUESTED', -- REQUESTED | APPROVED | REJECTED | REFUNDED
  resolution_note text,
  refund_amount_minor integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS return_requests_tenant_idx ON return_requests (tenant_id, status);

-- 5. Daily storefront analytics rollups
CREATE TABLE IF NOT EXISTS store_analytics_daily (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  date_key text NOT NULL, -- YYYY-MM-DD
  page_views integer NOT NULL DEFAULT 0,
  sessions integer NOT NULL DEFAULT 0,
  view_product integer NOT NULL DEFAULT 0,
  add_to_cart integer NOT NULL DEFAULT 0,
  begin_checkout integer NOT NULL DEFAULT 0,
  orders_paid integer NOT NULL DEFAULT 0,
  revenue_minor integer NOT NULL DEFAULT 0,
  refunded_minor integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, date_key)
);

-- 6. Bulk CSV import/export job tracker
CREATE TABLE IF NOT EXISTS catalog_import_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  direction text NOT NULL DEFAULT 'IMPORT', -- IMPORT | EXPORT
  status text NOT NULL DEFAULT 'QUEUED', -- QUEUED | RUNNING | COMPLETED | FAILED
  total_rows integer NOT NULL DEFAULT 0,
  processed_rows integer NOT NULL DEFAULT 0,
  errors_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE INDEX IF NOT EXISTS catalog_import_jobs_tenant_idx ON catalog_import_jobs (tenant_id);

-- 7. Pluggable merchant notification channels (WhatsApp Cloud API / custom webhook templates)
CREATE TABLE IF NOT EXISTS notification_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  channel text NOT NULL, -- whatsapp_cloud | custom_webhook
  enabled boolean NOT NULL DEFAULT true,
  events_json jsonb NOT NULL DEFAULT '["order.confirmed","order.shipped","checkout.abandoned"]'::jsonb,
  account_label text NOT NULL DEFAULT '',
  config_ciphertext text NOT NULL,
  config_iv text NOT NULL,
  config_tag text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, channel)
);

-- 8. Verified-buyer product reviews
CREATE TABLE IF NOT EXISTS product_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  buyer_email text NOT NULL,
  buyer_name text NOT NULL DEFAULT 'Verified Buyer',
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  title text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  media_urls_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'PENDING', -- PENDING | APPROVED | REJECTED
  verified_purchase boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS product_reviews_tenant_product_idx ON product_reviews (tenant_id, product_id, status);

-- Mandatory RLS on every new tenant table
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'inventory_reservations',
    'shipping_zones',
    'shipping_rates',
    'checkout_sessions',
    'return_requests',
    'store_analytics_daily',
    'catalog_import_jobs',
    'notification_channels',
    'product_reviews'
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
      inventory_reservations,
      shipping_zones,
      shipping_rates,
      checkout_sessions,
      return_requests,
      store_analytics_daily,
      catalog_import_jobs,
      notification_channels,
      product_reviews
    TO billionbiz_app;
  END IF;
END $$;
