import { Badge, Button, Card } from '@billionbiz/ui';
import { Globe, Plus, Trash2, UserPlus } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import type { ActiveStoreInfo } from '../../App';
import { adminV1Api } from '../../lib/adminV1Api';

export function SettingsPage({ store }: { store: ActiveStoreInfo }) {
  const storeId = store.id ?? '';
  const [domains, setDomains] = useState<
    Array<{ id: string; hostname: string; type: string; isPrimary: boolean; status: string }>
  >([]);
  const [cnameTarget, setCnameTarget] = useState('');
  const [newDomain, setNewDomain] = useState('');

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
      <div>
        <h1 className="font-display text-[32px] leading-[1.2]">Settings</h1>
        <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
          Manage custom domains, staff RBAC roles, and store identity for{' '}
          <strong>{store.name}</strong>.
        </p>
      </div>

      {/* Custom Domains */}
      <Card className="space-y-4 p-6">
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-[var(--bb-primary)]" />
          <h2 className="text-[18px] font-semibold">Custom Domains</h2>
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
          Point a <code>CNAME</code> record to{' '}
          <code>{cnameTarget || 'cname.shop.sterova.tech'}</code>. SSL provisions automatically once
          DNS propagates.
        </p>
        <ul className="divide-y divide-[var(--bb-border-subtle)]">
          {domains.map((d) => (
            <li key={d.id} className="flex items-center justify-between py-3 text-sm">
              <div>
                <span className="font-medium">{d.hostname}</span>{' '}
                {d.isPrimary && <Badge tone="info">Primary</Badge>}
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={d.status === 'ACTIVE' ? 'success' : 'warning'}>{d.status}</Badge>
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
            </li>
          ))}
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
