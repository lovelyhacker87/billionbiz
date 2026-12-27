import { type StoreProjectManifest, runChromeAudit } from '@billionbiz/theme-sdk';
import { AlertTriangle, CheckCircle2, Info, Loader2, Rocket, X } from 'lucide-react';
import { useMemo, useState } from 'react';

interface PublishModalProps {
  open: boolean;
  onClose: () => void;
  primaryHost: string;
  manifest: StoreProjectManifest;
  publishing: boolean;
  onConfirmPublish: (note: string) => Promise<void>;
  onJumpToChrome: () => void;
  onJumpToBrand: () => void;
}

export function PublishModal({
  open,
  onClose,
  primaryHost,
  manifest,
  publishing,
  onConfirmPublish,
  onJumpToChrome,
  onJumpToBrand,
}: PublishModalProps) {
  const [note, setNote] = useState('Published from Visual Editor');
  const audit = useMemo(() => runChromeAudit(manifest), [manifest]);

  if (!open) return null;

  const visibleHomeSections = (manifest.pages.home?.sections ?? []).filter((s) => s.visible).length;
  const hasBrandName = Boolean(manifest.header.logoText.trim());
  const errorCount = audit.issues.filter((i) => i.severity === 'error').length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !publishing) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E5E8EA] bg-white text-[#111827] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E5E8EA] px-5 py-4">
          <div className="flex items-center gap-2">
            <Rocket className="h-4 w-4 text-[#03313A]" />
            <h2 className="text-sm font-bold text-[#03313A]">Publish Storefront Live</h2>
          </div>
          <button
            type="button"
            disabled={publishing}
            onClick={onClose}
            aria-label="Close publish dialog"
            className="rounded-md p-1 text-[#6B7280] hover:bg-[#FAFAFA] hover:text-[#111827]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          <div className="flex items-center justify-between rounded-xl border border-[#E5E8EA] bg-[#FAFAFA] p-3.5">
            <div>
              <div className="text-[11px] font-medium text-[#6B7280]">Pre-Publish Audit Score</div>
              <div className="bb-tabular text-2xl font-bold text-[#03313A]">{audit.score}/100</div>
            </div>
            <div className="text-right text-[11px] text-[#6B7280]">
              <div>Target Domain</div>
              <div className="font-semibold text-[#111827]">{primaryHost}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onJumpToBrand();
              }}
              className="flex items-center gap-2 rounded-lg border border-[#E5E8EA] bg-white px-3 py-2 text-left hover:bg-[#FAFAFA]"
            >
              <CheckCircle2
                className={`h-3.5 w-3.5 shrink-0 ${
                  hasBrandName ? 'text-emerald-600' : 'text-[#D97706]'
                }`}
              />
              <span className="font-medium">
                {hasBrandName ? 'Brand name set' : 'Missing brand name'}
              </span>
            </button>
            <div className="flex items-center gap-2 rounded-lg border border-[#E5E8EA] bg-white px-3 py-2">
              <CheckCircle2
                className={`h-3.5 w-3.5 shrink-0 ${
                  visibleHomeSections > 0 ? 'text-emerald-600' : 'text-[#D97706]'
                }`}
              />
              <span className="font-medium">
                {visibleHomeSections} visible home section{visibleHomeSections === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          {audit.issues.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#111827]">
                  Audit Findings ({audit.issues.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onJumpToChrome();
                  }}
                  className="text-[11px] font-semibold text-[#064653] hover:underline"
                >
                  Open Chrome Audit →
                </button>
              </div>
              <ul className="bb-scroll max-h-32 space-y-1.5 overflow-y-auto">
                {audit.issues.map((issue) => (
                  <li
                    key={issue.id}
                    className="flex items-start gap-2 rounded-lg border border-[#E5E8EA] bg-[#FAFAFA] px-2.5 py-2"
                  >
                    {issue.severity === 'error' || issue.severity === 'warning' ? (
                      <AlertTriangle
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                          issue.severity === 'error' ? 'text-[#B91C1C]' : 'text-[#D97706]'
                        }`}
                      />
                    ) : (
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#064653]" />
                    )}
                    <span className="leading-snug text-[#111827]">{issue.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <label className="block space-y-1">
            <span className="font-semibold text-[#111827]">Release Note</span>
            <textarea
              rows={2}
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Describe what changed in this release..."
              className="w-full rounded-lg border border-[#E5E8EA] bg-white p-2.5 text-xs focus:border-[#064653] focus:outline-none"
            />
          </label>
        </div>

        <div className="flex items-center justify-between border-t border-[#E5E8EA] bg-[#FAFAFA] px-5 py-3">
          <span className="text-[11px] text-[#6B7280]">
            {errorCount > 0
              ? `${errorCount} critical issue${errorCount === 1 ? '' : 's'} flagged — you can still publish.`
              : 'Creates an immutable release with instant rollback.'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={publishing}
              onClick={onClose}
              className="rounded-lg border border-[#E5E8EA] bg-white px-3.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={publishing}
              onClick={() => void onConfirmPublish(note.trim() || 'Published from Visual Editor')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFBC11] px-4 py-1.5 text-xs font-bold text-[#03313A] hover:opacity-95 disabled:opacity-60"
            >
              {publishing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{publishing ? 'Publishing…' : 'Publish Now'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
