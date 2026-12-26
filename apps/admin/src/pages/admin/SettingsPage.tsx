import { Badge, Button, Card } from '@billionbiz/ui';
import { Link } from '@tanstack/react-router';
import { CreditCard, Globe, Lock, Plus, SlidersHorizontal, Trash2, UserPlus } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import type { ActiveStoreInfo } from '../../App';
import { AdminPageHeader } from '../../components/admin/AdminPrimitives';
import { adminV1Api } from '../../lib/adminV1Api';
import { v1Api } from '../../lib/api';

export function SettingsPage({ store }: { store: ActiveStoreInfo }) {
  const storeId = store.id ?? '';
  const [domains, setDomains] = useState<
    Array<{
      id: string;
      hostname: string;
      type: string;
      isPrimary: boolean;
      status: string;
      sslStatus?: string;
      dnsRecordsJson?: Array<{ type: string; name: string; value: string }>;
      verificationError?: string | null;
    }>
  >([]);
  const [cnameTarget, setCnameTarget] = useState('');
  const [newDomain, setNewDomain] = useState('');
  const [backupPw, setBackupPw] = useState('');
  const [pwMsg, setPwMsg] = useState<string | null>(null);

  const [staff, setStaff] = useState<
    Array<{ id: string; email: string; name: string; role: string; status: string }>
  >([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'ADMIN' | 'EDITOR' | 'FULFILLMENT' | 'VIEWER'>(
    'EDITOR',
  );

  const load = useCallback(async () => {
    if (!storeId) return;
    const [dRes, sRes] = await Promise.all([
      adminV1Api.listDomains(storeId),
      adminV1Api.listStaff(storeId),
    ]);
    setDomains(dRes.domains);
    setCnameTarget(dRes.cnameTarget);
    setStaff(sRes.staff);
  }, [storeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAddDomain = async (e: FormEvent) => {
    e.preventDefault();
    if (!storeId || !newDomain.trim()) return;
    await adminV1Api.addDomain(storeId, newDomain.trim());
    setNewDomain('');
    await load();
  };

  const handleInviteStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!storeId || !inviteEmail.trim()) return;
    await adminV1Api.inviteStaff(storeId, { email: inviteEmail.trim(), role: inviteRole });
    setInviteEmail('');
    await load();
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Settings"
        description={
          <>
            Manage custom domains, staff roles, billing, and store identity for{' '}
            <strong className="font-semibold text-[#1B1D1A]">{store.name}</strong>.
          </>
        }
      />

      {/* Custom Domains */}
      {/* Billing & Trial Link */}
      <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-center gap-3">
          <CreditCard className="h-5 w-5 text-[var(--bb-primary)]" />
          <div>
            <h2 className="text-[16px] font-semibold">Billing &amp; Plan</h2>
            <p className="text-xs text-[var(--bb-text-secondary)]">
              Manage your 14-day free trial, Razorpay subscription, and plan usage limits.
            </p>
          </div>
        </div>
        <Link to="/settings/billing">
          <Button variant="secondary" size="sm">
            Open Billing
          </Button>
        </Link>
      </Card>

      {/* Store Operations Shortcut */}
      <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-center gap-3">
          <SlidersHorizontal className="h-5 w-5 text-[var(--bb-primary)]" />
          <div>
            <h2 className="text-[16px] font-semibold">
              Shipping, GST, Pixels, Returns &amp; Reviews
            </h2>
            <p className="text-xs text-[var(--bb-text-secondary)]">
              Configure shipping zones, GSTIN &amp; tax rates, Meta/GA4/GTM pixels, COD RTO Shield,
              WhatsApp notifications, and moderation queues.
            </p>
          </div>
        </div>
        <Link to="/operations">
          <Button variant="secondary" size="sm">
            Open Operations
          </Button>
        </Link>
      </Card>

      {/* Account Security — Optional Backup Password (moved from onboarding) */}
      <Card className="space-y-3 p-6">
        <div className="flex items-center gap-2">
          <Lock className="h-5 w-5 text-[var(--bb-primary)]" />
          <h2 className="text-[16px] font-semibold">Account Security</h2>
        </div>
        <p className="text-xs text-[var(--bb-text-secondary)]">
          Email OTP login is always active. Optionally set a backup password for faster sign-in.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (backupPw.length < 8) return setPwMsg('Password must be at least 8 characters.');
            await v1Api.saveOptionalPassword({ skip: false, password: backupPw });
            setBackupPw('');
            setPwMsg('Backup password saved.');
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="password"
            value={backupPw}
            onChange={(e) => setBackupPw(e.target.value)}
            placeholder="New backup password (8+ characters)"
            className="h-10 flex-1 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
          />
          <Button type="submit" variant="secondary" size="sm">
            Save password
          </Button>
        </form>
        {pwMsg && <p className="text-xs text-[var(--bb-primary)]">{pwMsg}</p>}
      </Card>

      {/* Custom Domains */}
      <Card className="space-y-4 p-6">
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-[var(--bb-primary)]" />
          <h2 className="text-[18px] font-semibold">Custom Domains &amp; Automated SSL</h2>
        </div>
        <form onSubmit={handleAddDomain} className="flex flex-col gap-3 sm:flex-row">
          <input
            required
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            placeholder="shop.yourbrand.com"
            className="h-11 flex-1 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
          />
          <Button type="submit">
            <Plus className="h-4 w-4" /> Connect domain
          </Button>
        </form>
        <p className="text-xs text-[var(--bb-text-secondary)]">
          Subdomains use a <code>CNAME</code> to{' '}
          <code>{cnameTarget || 'your store CNAME target'}</code>; apex domains use an{' '}
          <code>A</code> record to <code>76.76.21.21</code>. SSL provisions automatically via
          Vercel.
        </p>
        <ul className="divide-y divide-[var(--bb-border-subtle)]">
          {domains.map((d) => {
            const effectiveStatus = d.sslStatus || d.status;
            return (
              <li key={d.id} className="space-y-2 py-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-medium">{d.hostname}</span>{' '}
                    {d.isPrimary && <Badge tone="info">Primary</Badge>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      tone={
                        effectiveStatus === 'ACTIVE'
                          ? 'success'
                          : effectiveStatus === 'ERROR'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {effectiveStatus}
                    </Badge>
                    {d.type === 'CUSTOM' && (
                      <>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={async () => {
                            await adminV1Api.verifyDomain(storeId, d.id);
                            await load();
                          }}
                        >
                          Verify DNS
                        </Button>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminV1Api.deleteDomain(storeId, d.id);
                            await load();
                          }}
                          className="rounded p-1 text-[var(--bb-danger)] hover:bg-[var(--bb-danger-bg)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {d.type === 'CUSTOM' &&
                  effectiveStatus !== 'ACTIVE' &&
                  d.dnsRecordsJson &&
                  d.dnsRecordsJson.length > 0 && (
                    <div className="rounded-lg border border-[var(--bb-border-subtle)] bg-[var(--bb-surface-muted)] p-2.5 text-xs">
                      {d.dnsRecordsJson.map((r) => (
                        <div key={`${r.type}-${r.name}`} className="font-mono">
                          {r.type} · {r.name} → {r.value}
                        </div>
                      ))}
                      {d.verificationError && (
                        <div className="mt-1 text-[var(--bb-danger)]">{d.verificationError}</div>
                      )}
                    </div>
                  )}
              </li>
            );
          })}
        </ul>
      </Card>

      {/* Staff & RBAC */}
      <Card className="space-y-4 p-6">
        <div className="flex items-center gap-2">
          <UserPlus className="h-5 w-5 text-[var(--bb-primary)]" />
          <h2 className="text-[18px] font-semibold">Staff &amp; RBAC Roles</h2>
        </div>
        <form onSubmit={handleInviteStaff} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            required
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="teammate@yourbrand.com"
            className="h-11 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
          />
          <select
            value={inviteRole}
            onChange={(e) =>
              setInviteRole(e.target.value as 'ADMIN' | 'EDITOR' | 'FULFILLMENT' | 'VIEWER')
            }
            className="h-11 rounded-[10px] border border-[var(--bb-border-default)] bg-white px-3 text-sm"
          >
            <option value="ADMIN">Admin</option>
            <option value="EDITOR">Editor (Catalog &amp; Visual Builder)</option>
            <option value="FULFILLMENT">Fulfillment (Orders &amp; Inventory)</option>
            <option value="VIEWER">Viewer (Read-only)</option>
          </select>
          <Button type="submit">Invite staff</Button>
        </form>
        <ul className="divide-y divide-[var(--bb-border-subtle)]">
          {staff.map((m) => (
            <li key={m.id} className="flex items-center justify-between py-3 text-sm">
              <div>
                <div className="font-medium">{m.email}</div>
                <div className="text-xs text-[var(--bb-text-tertiary)]">{m.name || 'Invited'}</div>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={m.role === 'OWNER' ? 'info' : 'neutral'}>{m.role}</Badge>
                {m.role !== 'OWNER' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await adminV1Api.removeStaff(storeId, m.id);
                      await load();
                    }}
                    className="rounded p-1 text-[var(--bb-danger)] hover:bg-[var(--bb-danger-bg)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
