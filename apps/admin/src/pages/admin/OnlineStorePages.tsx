import { Badge, Button, Card } from '@billionbiz/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ExternalLink, FileText, Layers, Palette } from 'lucide-react';
import { adminApi } from '../../lib/adminApi';

export function OnlineStoreOverviewPage({
  storeSlug,
  domain,
}: { storeSlug: string; domain: string }) {
  const liveStoreUrl = `http://localhost:3001/?store=${encodeURIComponent(storeSlug)}`;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] leading-[1.2] text-[var(--bb-text-primary)]">
            Online Store
          </h1>
          <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
            Active domain:{' '}
            <span className="font-mono text-[13px] font-semibold text-[var(--bb-primary)]">
              {domain}
            </span>
          </p>
        </div>
        <a href={liveStoreUrl} target="_blank" rel="noreferrer">
          <Button variant="primary" size="md">
            View Live Store <ExternalLink className="h-4 w-4" strokeWidth={1.8} />
          </Button>
        </a>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Card className="space-y-3">
          <div className="flex items-center gap-2.5 text-[16px] font-semibold text-[var(--bb-text-primary)]">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--bb-primary-soft)] text-[var(--bb-primary)]">
              <Palette className="h-4 w-4" strokeWidth={1.8} />
            </span>
            Live Multi-Tenant Storefront
          </div>
          <p className="text-[14px] leading-[1.55] text-[var(--bb-text-secondary)]">
            Rendered natively by <code className="font-mono text-[12px]">apps/storefront</code>{' '}
            using canonical reusable blocks. Your landing page starts empty so you compose custom
            sections one by one.
          </p>
          <a href={liveStoreUrl} target="_blank" rel="noreferrer" className="inline-block pt-1">
            <Button variant="secondary" size="sm">
              Open Preview
            </Button>
          </a>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2.5 text-[16px] font-semibold text-[var(--bb-text-primary)]">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--bb-warning-bg)] text-[var(--bb-warning)]">
              <Layers className="h-4 w-4" strokeWidth={1.8} />
            </span>
            Visual /editor Studio
          </div>
          <p className="text-[14px] leading-[1.55] text-[var(--bb-text-secondary)]">
            Complete Header editor, Footer editor, Product Details editor,{' '}
            <code className="font-mono text-[12px]">/editor/design</code>,{' '}
            <code className="font-mono text-[12px]">/editor/brand</code>, and{' '}
            <code className="font-mono text-[12px]">/editor/settings</code>.
          </p>
          <Link to="/editor/$tab" params={{ tab: 'pages' }} className="inline-block pt-1">
            <Button variant="accent" size="sm">
              Open Visual /editor
            </Button>
          </Link>
        </Card>
      </div>
    </div>
  );
}

export function StorePagesListPage() {
  const { data } = useQuery({
    queryKey: ['admin-pages'],
    queryFn: adminApi.getPages,
    retry: false,
  });
  const pages = data?.pages ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] leading-[1.2] text-[var(--bb-text-primary)]">
          Pages
        </h1>
        <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
          Manage storefront and system pages.
        </p>
      </div>
      <Card className="overflow-hidden p-0">
        {pages.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <FileText
              className="mx-auto mb-2.5 h-7 w-7 text-[var(--bb-text-tertiary)]"
              strokeWidth={1.8}
            />
            <p className="text-[14px] font-medium text-[var(--bb-text-primary)]">
              Starter pages will appear once PostgreSQL is connected
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--bb-border-subtle)]">
            {pages.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between px-5 py-4 transition-colors hover:bg-[var(--bb-bg)]"
              >
                <div>
                  <div className="text-[14px] font-semibold text-[var(--bb-text-primary)]">
                    {p.name}
                  </div>
                  <div className="font-mono text-[12px] text-[var(--bb-text-tertiary)]">
                    {p.path}
                  </div>
                </div>
                <Badge tone={p.status === 'published' ? 'success' : 'neutral'}>{p.status}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export function ThemesEditorPage({ storeSlug }: { storeSlug: string }) {
  const draftUrl = `http://localhost:3001/?store=${encodeURIComponent(storeSlug)}&preview=draft`;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] leading-[1.2] text-[var(--bb-text-primary)]">
          Themes &amp; Visual /editor
        </h1>
        <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
          Live draft preview bridge powered by{' '}
          <code className="font-mono text-[12px]">apps/storefront</code> and atomic release
          snapshots.
        </p>
      </div>
      <Card className="space-y-4 py-14 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-[14px] bg-[var(--bb-primary-soft)] text-[var(--bb-primary)]">
          <Layers className="h-6 w-6" strokeWidth={1.8} />
        </span>
        <p className="text-[16px] font-semibold text-[var(--bb-text-primary)]">
          Draft preview bridge is live and ready
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-1">
          <Link to="/editor/$tab" params={{ tab: 'pages' }}>
            <Button variant="primary" size="md">
              Launch Visual /editor
            </Button>
          </Link>
          <a href={draftUrl} target="_blank" rel="noreferrer">
            <Button variant="secondary" size="md">
              Open Draft Storefront <ExternalLink className="h-4 w-4" strokeWidth={1.8} />
            </Button>
          </a>
        </div>
      </Card>
    </div>
  );
}
