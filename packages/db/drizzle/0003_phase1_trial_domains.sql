-- Phase 1 Additive Migration: Trial-First Subscriptions, Razorpay Subscriptions & Custom Domain SSL
-- Preserves all existing live rows safely (idempotent ADD COLUMN IF NOT EXISTS).

-- 1. saas_plans: cache lazily-created Razorpay Subscription Plan IDs
ALTER TABLE saas_plans
  ADD COLUMN IF NOT EXISTS razorpay_plan_monthly_id text,
  ADD COLUMN IF NOT EXISTS razorpay_plan_yearly_id text;

-- 2. tenants: 14-day Free Trial lifecycle & 5-day PAST_DUE grace period
ALTER TABLE tenants
  ADD COLUMN IF NOT EXISTS plan_id uuid REFERENCES saas_plans(id),
  ADD COLUMN IF NOT EXISTS plan_status text NOT NULL DEFAULT 'TRIALING',
  ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS past_due_until timestamptz;

UPDATE tenants
SET trial_ends_at = created_at + INTERVAL '14 days'
WHERE trial_ends_at IS NULL AND plan_status = 'TRIALING';

-- 3. saas_subscriptions: Razorpay Subscriptions lifecycle fields
ALTER TABLE saas_subscriptions
  ADD COLUMN IF NOT EXISTS razorpay_subscription_id text,
  ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS grace_period_ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancel_at_period_end boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS saas_subs_tenant_idx ON saas_subscriptions (tenant_id);
CREATE INDEX IF NOT EXISTS saas_subs_rzp_sub_idx ON saas_subscriptions (razorpay_subscription_id);

-- 4. store_domains: automated Vercel Domains API + SSL status & DNS instructions
ALTER TABLE store_domains
  ADD COLUMN IF NOT EXISTS ssl_status text NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS vercel_domain_id text,
  ADD COLUMN IF NOT EXISTS dns_records_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS verification_error text,
  ADD COLUMN IF NOT EXISTS last_checked_at timestamptz;

-- 5. store_projects: lightweight tax & tracking pixels config returned by /resolve
ALTER TABLE store_projects
  ADD COLUMN IF NOT EXISTS tax_config_json jsonb NOT NULL DEFAULT '{"taxInclusive":true,"gstin":"","originState":"","defaultTaxRate":18}'::jsonb,
  ADD COLUMN IF NOT EXISTS tracking_pixels_json jsonb NOT NULL DEFAULT '{"metaPixelId":"","ga4MeasurementId":"","gtmContainerId":""}'::jsonb;

-- 6. Ensure restricted billionbiz_app role retains privileges on updated tables (if role exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'billionbiz_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON saas_plans, tenants, saas_subscriptions, store_domains, store_projects TO billionbiz_app;
  END IF;
END $$;
