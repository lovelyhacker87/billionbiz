import type { StoreProjectManifest } from '@billionbiz/theme-sdk';
import { useNavigate } from '@tanstack/react-router';
import { AlertCircle, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { API_BASE_URL } from '../../lib/authClient';
import { type ReleaseSummary, StoreEditorShell } from './StoreEditorShell';

interface DraftPayload {
  storeId: string;
  storeName: string;
  storeSlug: string;
  primaryHost: string;
  previewHost: string;
  rootDomain: string;
  draftRevision?: number;
  publishedReleaseId: string | null;
  manifest: StoreProjectManifest;
  releases: ReleaseSummary[];
}

export function VisualEditorRoute({ storeId }: { storeId: string }) {
  const navigate = useNavigate();
  const [data, setData] = useState<DraftPayload | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setError(null);
    Promise.all([
      fetch(`${API_BASE_URL}/v1/stores/${storeId}/editor/draft`, {
        credentials: 'include',
      }).then(async (r) => {
        if (!r.ok) throw new Error(`Failed to load draft (${r.status})`);
        return (await r.json()) as DraftPayload;
      }),
      fetch(`${API_BASE_URL}/v1/stores/${storeId}/editor/preview-token`, {
        method: 'POST',
        credentials: 'include',
      }).then(async (r) => {
        if (!r.ok) throw new Error(`Failed to issue preview token (${r.status})`);
        return (await r.json()) as { token: string };
      }),
    ])
      .then(([draft, tok]) => {
        if (!active) return;
        setData(draft);
        setToken(tok.token);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to open visual editor.');
      });

    return () => {
      active = false;
    };
  }, [storeId]);

  if (error) {
    return (
      <div className="grid h-screen place-items-center bg-[var(--bb-bg)] p-6">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <AlertCircle className="mx-auto mb-3 h-8 w-8 text-red-600" />
          <p className="text-sm font-semibold text-slate-900">Could not load visual editor</p>
          <p className="mt-1 text-xs text-slate-600">{error}</p>
          <button
            type="button"
            onClick={() => navigate({ to: '/' })}
            className="mt-4 rounded-lg bg-[var(--bb-primary)] px-4 py-2 text-xs font-semibold text-white"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (!data || !token) {
    return (
      <div className="grid h-screen place-items-center bg-[var(--bb-bg)] text-[var(--bb-text-secondary)]">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--bb-primary)]" />
          <span>Opening live visual editor…</span>
        </div>
      </div>
    );
  }

  return (
    <StoreEditorShell
      storeId={data.storeId}
      storeName={data.storeName}
      primaryHost={data.primaryHost}
      previewHost={data.previewHost}
      previewToken={token}
      initialManifest={data.manifest}
      initialReleases={data.releases}
      initialDraftRevision={data.draftRevision}
      initialPublishedReleaseId={data.publishedReleaseId}
      apiBaseUrl={API_BASE_URL}
      rootDomain={data.rootDomain}
      onExit={() => navigate({ to: '/' })}
    />
  );
}
