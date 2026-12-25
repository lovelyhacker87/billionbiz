'use client';

import type { StoreProjectManifest } from '@billionbiz/theme-sdk';
import { Loader2, Search } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { formatMoney, getPublicApiBase } from '../lib/store-project-loader';
import { StoreChrome } from './StoreChrome';

interface SearchProductHit {
  id: string;
  title: string;
  handle: string;
  featuredImageUrl: string | null;
  priceMinor: number;
  compareAtMinor: number | null;
}

export function SearchPageClient({
  manifest,
  tenantId,
  initialQuery,
}: {
  manifest: StoreProjectManifest;
  tenantId: string;
  initialQuery: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<SearchProductHit[]>([]);
  const [source, setSource] = useState('');
  const [loading, setLoading] = useState(false);

  const runSearch = useCallback(
    async (q: string) => {
      setLoading(true);
      try {
        const res = await fetch(
          `${getPublicApiBase()}/v1/storefront/${tenantId}/search?q=${encodeURIComponent(q)}`,
        );
        const data = (await res.json()) as { source?: string; products?: SearchProductHit[] };
        setSource(data.source ?? '');
        setResults(data.products ?? []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    },
    [tenantId],
  );

  useEffect(() => {
    void runSearch(initialQuery);
  }, [initialQuery, runSearch]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(query);
  };

  return (
    <StoreChrome manifest={manifest}>
      <div style={{ maxWidth: 'var(--bb-container)' }} className="mx-auto px-6 py-12">
        <h1 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-3xl font-bold">
          Search {manifest.store.name}
        </h1>

        <form onSubmit={handleSubmit} className="mt-6 flex max-w-xl gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products..."
              style={{ border: '1px solid var(--bb-border)', borderRadius: 'var(--bb-radius)' }}
              className="w-full bg-white py-2.5 pl-9 pr-4 text-sm"
            />
          </div>
          <button
            type="submit"
            style={{
              backgroundColor: 'var(--bb-primary)',
              color: 'var(--bb-primary-fg)',
              borderRadius: 'var(--bb-radius)',
            }}
            className="px-6 text-sm font-semibold"
          >
            Search
          </button>
        </form>

        {loading ? (
          <div className="mt-12 flex items-center gap-2 text-sm opacity-70">
            <Loader2 className="h-4 w-4 animate-spin" /> Searching catalog...
          </div>
        ) : results.length === 0 ? (
          <p className="mt-12 text-sm" style={{ color: 'var(--bb-muted)' }}>
            No products found for “{query}”.
          </p>
        ) : (
          <>
            <p className="mt-4 text-xs" style={{ color: 'var(--bb-muted)' }}>
              {results.length} result{results.length === 1 ? '' : 's'}
              {source ? ` · powered by ${source}` : ''}
            </p>
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {results.map((p) => (
                <a
                  key={p.id}
                  href={`/products/${p.handle}`}
                  style={{
                    backgroundColor: 'var(--bb-surface)',
                    border: '1px solid var(--bb-border)',
                    borderRadius: 'var(--bb-radius)',
                  }}
                  className="overflow-hidden"
                >
                  <div className="aspect-square bg-slate-100">
                    {p.featuredImageUrl && (
                      <img
                        src={p.featuredImageUrl}
                        alt={p.title}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="p-4">
                    <div className="text-sm font-semibold">{p.title}</div>
                    <div className="mt-1 text-sm font-bold">
                      {formatMoney(p.priceMinor, manifest.store.currency, manifest.store.locale)}
                    </div>
                  </div>
                </a>
              ))}
            </div>
          </>
        )}
      </div>
    </StoreChrome>
  );
}
