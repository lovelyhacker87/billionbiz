import { Badge, Button, Card } from '@billionbiz/ui';
import { AlertTriangle, CheckCircle2, CreditCard, Loader2, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { adminV1Api } from '../../lib/adminV1Api';

interface RazorpaySubWindow extends Window {
  Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if ((window as RazorpaySubWindow).Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function formatPrice(minor: number, currency: string) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(minor / 100);
}

export function BillingPage({ storeId }: { storeId: string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof adminV1Api.getBilling>> | null>(null);
  const [cycle, setCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const [canceling, setCanceling] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await adminV1Api.getBilling(storeId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load billing info.');
    }
  }, [storeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubscribe = async (planId: string) => {
    setBusyPlanId(planId);
    setError(null);
    setMessage(null);
    try {
      const res = await adminV1Api.subscribePlan(storeId, { planId, billingCycle: cycle });
      if (res.mode === 'bypass_unconfigured') {
        setMessage('Plan activated cleanly.');
        await load();
        return;
      }

      const loaded = await loadRazorpayScript();
      const Rzp = (window as RazorpaySubWindow).Razorpay;
      if (!loaded || !Rzp || !res.razorpay) {
        throw new Error('Could not load Razorpay checkout.');
      }

      const rzp = new Rzp({
        key: res.razorpay.keyId,
        subscription_id: res.razorpay.subscriptionId,
        name: res.razorpay.name,
        description: res.razorpay.description,
        handler: async (resp: {
          razorpay_payment_id: string;
          razorpay_subscription_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await adminV1Api.verifySubscription(storeId, {
              subscriptionId: res.subscriptionId,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySubscriptionId: resp.razorpay_subscription_id,
              razorpaySignature: resp.razorpay_signature,
            });
            setMessage('Subscription activated! Thank you for upgrading.');
            await load();
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Unable to verify subscription.');
          } finally {
            setBusyPlanId(null);
          }
        },
        modal: { ondismiss: () => setBusyPlanId(null) },
      });
      rzp.open();
      return;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Subscription failed.');
    } finally {
      setBusyPlanId(null);
    }
  };

  const handleCancel = async () => {
    setCanceling(true);
    setError(null);
    try {
      await adminV1Api.cancelSubscription(storeId);
      setMessage('Subscription will cancel at the end of the current billing period.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel subscription.');
    } finally {
      setCanceling(false);
    }
  };

  if (!data) {
    return (
      <div className="flex items-center gap-2 py-12 text-sm text-[var(--bb-text-secondary)]">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading billing...
      </div>
    );
  }

  const { entitlements, subscription, plans } = data;
  const trialDaysLeft = entitlements.trialEndsAt
    ? Math.max(0, Math.ceil((new Date(entitlements.trialEndsAt).getTime() - Date.now()) / 86400000))
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] leading-[1.2] text-[var(--bb-text-primary)]">
            Billing &amp; Plan
          </h1>
          <p className="mt-1 text-sm text-[var(--bb-text-secondary)]">
            Manage your BillionBiz SaaS subscription, trial status, and usage limits.
          </p>
        </div>
        <div className="inline-flex rounded-full border border-[var(--bb-border-default)] bg-white p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setCycle('MONTHLY')}
            className={`rounded-full px-3.5 py-1.5 font-medium ${cycle === 'MONTHLY' ? 'bg-[var(--bb-primary)] text-white' : 'text-[var(--bb-text-secondary)]'}`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setCycle('YEARLY')}
            className={`rounded-full px-3.5 py-1.5 font-medium ${cycle === 'YEARLY' ? 'bg-[var(--bb-primary)] text-white' : 'text-[var(--bb-text-secondary)]'}`}
          >
            Yearly
          </button>
        </div>
      </div>

      {message && (
        <div className="flex items-center gap-2 rounded-[10px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4" /> {message}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4" /> {error}
        </div>
      )}

      {/* Active Status & Usage */}
      <Card className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CreditCard className="h-5 w-5 text-[var(--bb-primary)]" />
            <span className="text-[18px] font-semibold">{entitlements.planName}</span>
            <Badge
              tone={
                entitlements.planStatus === 'ACTIVE'
                  ? 'success'
                  : entitlements.planStatus === 'TRIALING'
                    ? 'info'
                    : entitlements.planStatus === 'PAST_DUE'
                      ? 'warning'
                      : 'danger'
              }
            >
              {entitlements.planStatus}
            </Badge>
          </div>
          {entitlements.planStatus === 'TRIALING' && trialDaysLeft !== null && (
            <span className="text-sm font-medium text-[var(--bb-primary)]">
              {trialDaysLeft} day{trialDaysLeft === 1 ? '' : 's'} left in free trial
            </span>
          )}
          {entitlements.planStatus === 'ACTIVE' && !subscription?.cancelAtPeriodEnd && (
            <Button variant="secondary" size="sm" disabled={canceling} onClick={handleCancel}>
              {canceling ? 'Canceling...' : 'Cancel at period end'}
            </Button>
          )}
        </div>

        <div className="grid gap-4 pt-2 sm:grid-cols-3">
          <div className="rounded-[12px] border border-[var(--bb-border-subtle)] bg-[var(--bb-surface-muted)] p-4">
            <div className="text-xs text-[var(--bb-text-secondary)]">Products used</div>
            <div className="mt-1 text-xl font-bold">
              {entitlements.usage.products} / {entitlements.limits.maxProducts}
            </div>
          </div>
          <div className="rounded-[12px] border border-[var(--bb-border-subtle)] bg-[var(--bb-surface-muted)] p-4">
            <div className="text-xs text-[var(--bb-text-secondary)]">Staff seats</div>
            <div className="mt-1 text-xl font-bold">
              {entitlements.usage.staff} / {entitlements.limits.maxStaff}
            </div>
          </div>
          <div className="rounded-[12px] border border-[var(--bb-border-subtle)] bg-[var(--bb-surface-muted)] p-4">
            <div className="text-xs text-[var(--bb-text-secondary)]">Custom domains</div>
            <div className="mt-1 text-xl font-bold">
              {entitlements.limits.customDomain
                ? `${entitlements.usage.customDomains} connected`
                : 'Upgrade required'}
            </div>
          </div>
        </div>
      </Card>

      {/* Plans Grid */}
      <div className="grid gap-5 md:grid-cols-3">
        {plans.map((plan) => {
          const price = cycle === 'YEARLY' ? plan.priceYearlyMinor : plan.priceMonthlyMinor;
          const isCurrent = entitlements.planStatus === 'ACTIVE' && entitlements.planId === plan.id;
          return (
            <Card key={plan.id} className="flex flex-col justify-between space-y-5 p-6">
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-[18px] font-semibold">{plan.name}</h2>
                  {plan.slug === 'growth' && <Badge tone="info">Popular</Badge>}
                </div>
                <p className="mt-1 text-xs text-[var(--bb-text-secondary)]">{plan.description}</p>
                <div className="mt-4">
                  <span className="text-3xl font-bold">{formatPrice(price, plan.currency)}</span>
                  <span className="text-xs text-[var(--bb-text-tertiary)]">
                    /{cycle === 'YEARLY' ? 'yr' : 'mo'}
                  </span>
                </div>
                <ul className="mt-4 space-y-1.5 text-xs text-[var(--bb-text-secondary)]">
                  <li>Up to {plan.limitsJson.maxProducts.toLocaleString()} products</li>
                  <li>Up to {plan.limitsJson.maxStaff} staff accounts</li>
                  <li>
                    {plan.limitsJson.customDomain
                      ? 'Custom domain + automated SSL'
                      : 'Subdomain only'}
                  </li>
                </ul>
              </div>
              <Button
                disabled={isCurrent || busyPlanId === plan.id}
                onClick={() => void handleSubscribe(plan.id)}
                className="w-full"
              >
                {busyPlanId === plan.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isCurrent ? (
                  'Current Plan'
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" /> Choose {plan.name}
                  </>
                )}
              </Button>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
