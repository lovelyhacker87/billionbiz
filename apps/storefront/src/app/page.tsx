'use client';

import { StoreButton, StoreHeading } from '@billionbiz/theme-sdk';
import { Layers } from 'lucide-react';
import Link from 'next/link';
import { useStorefront } from '../components/StorefrontProvider';
import { buildStoreHref } from '../lib/storefront-shared';

export default function HomePage() {
  const { data, liveSectionsByPath } = useStorefront();
  const sections = liveSectionsByPath['/'] ?? [];
  const href = (path: string) => buildStoreHref(path, data.store.slug, data.previewMode);

  // Landing page stays intentionally empty until the merchant adds custom sections one by one
  if (sections.length === 0) {
    return (
      <section className="mx-auto flex min-h-[60vh] max-w-4xl flex-col items-center justify-center px-4 py-20 text-center">
        <div className="w-full rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-6 py-16">
          <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500">
            <Layers className="h-5 w-5" />
          </span>
          <StoreHeading level="h1" className="text-2xl sm:text-3xl">
            {data.store.name}
          </StoreHeading>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--bb-muted,#64748b)]">
            Your landing page canvas is intentionally empty so you can compose your own reusable
            sections one by one in <code className="font-mono text-xs">/editor</code>.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link href={href('/shop')}>
              <StoreButton variant="primary">Browse Catalog</StoreButton>
            </Link>
            <a href="http://localhost:5173/editor/pages">
              <StoreButton variant="outline">Open /editor</StoreButton>
            </a>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div>
      {sections
        .filter((s) => !s.isHidden)
        .map((section) => (
          <section
            key={section.id}
            data-bb-section-id={section.id}
            className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8"
          >
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Custom Section
              </p>
              <h2 className="mt-1 text-xl font-bold text-slate-900">{section.name}</h2>
            </div>
          </section>
        ))}
    </div>
  );
}
