import React, { useEffect, useState } from 'react';
import {
  Check,
  FileCode2,
  FolderGit2,
  Github,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import { ShieldItem, ShieldStyle } from '../types/studio';
import { useGitHubRepoState } from '../utils/githubRepoStore';
import {
  DetectedRepoStack,
  detectRepoStack,
} from '../utils/repoStackDetector';
import { buildShieldImageUrl } from '../utils/shieldUrl';
import { CustomSelect, SelectOption } from './ui/CustomSelect';

interface RepoStackDetectorModalProps {
  open: boolean;
  onClose: () => void;
  onInsertBadges: (items: ShieldItem[]) => void;
}

const STYLE_OPTIONS: SelectOption[] = [
  { value: 'for-the-badge', label: 'For The Badge' },
  { value: 'flat-square', label: 'Flat Square' },
  { value: 'flat', label: 'Flat' },
  { value: 'plastic', label: 'Plastic' },
];

export const RepoStackDetectorModal: React.FC<RepoStackDetectorModalProps> = ({
  open,
  onClose,
  onInsertBadges,
}) => {
  const gh = useGitHubRepoState();
  const [repoInput, setRepoInput] = useState('');
  const [style, setStyle] = useState<ShieldStyle>('for-the-badge');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DetectedRepoStack | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const runScan = async (targetRepo: string, branch?: string) => {
    if (!targetRepo.trim()) {
      setError('Enter owner/repo or a GitHub URL.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const detected = await detectRepoStack(
        targetRepo,
        branch,
        gh.token,
        style
      );
      setResult(detected);
      const allIds = new Set<string>([
        ...detected.dynamicBadges.map((b) => b.id),
        ...detected.techBadges.map((b) => b.id),
      ]);
      setSelectedIds(allIds);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to analyze repository.'
      );
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const connected = gh.selectedRepo?.full_name;
    if (connected) {
      setRepoInput(connected);
      void runScan(connected, gh.selectedBranch);
    }
  }, [open, gh.selectedRepo?.full_name, gh.selectedBranch]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const toggleBadge = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const applyStyle = (item: ShieldItem): ShieldItem => ({
    ...item,
    style,
  });

  const allBadges = result
    ? [...result.dynamicBadges, ...result.techBadges]
    : [];
  const chosenBadges = allBadges
    .filter((b) => selectedIds.has(b.id))
    .map(applyStyle);

  const handleInsert = () => {
    if (chosenBadges.length === 0) return;
    onInsertBadges(chosenBadges);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#064E3B]/25 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="squircle flex max-h-[88vh] w-full max-w-3xl flex-col border border-[#CFE4D8] bg-white p-6 shadow-[0_24px_60px_-12px_rgba(6,78,59,0.24)]"
      >
        {/* Header */}
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#E6F4EC] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
                <Github className="h-4 w-4" />
              </span>
              <h2 className="font-editorial text-xl font-bold text-[#0F1F18]">
                Auto-Detect Repo Stack
              </h2>
            </div>
            <p className="mt-1 text-sm text-[#527362]">
              Scans <code className="rounded bg-[#F2FBF6] px-1 text-xs font-semibold text-[#065F46]">package.json</code>,{' '}
              <code className="rounded bg-[#F2FBF6] px-1 text-xs font-semibold text-[#065F46]">requirements.txt</code>,{' '}
              <code className="rounded bg-[#F2FBF6] px-1 text-xs font-semibold text-[#065F46]">Cargo.toml</code>,{' '}
              <code className="rounded bg-[#F2FBF6] px-1 text-xs font-semibold text-[#065F46]">go.mod</code>, &amp;{' '}
              <code className="rounded bg-[#F2FBF6] px-1 text-xs font-semibold text-[#065F46]">LICENSE</code> to suggest badges automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="squircle-sm p-2 text-[#527362] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Repo Input & Style Controls */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runScan(
              repoInput,
              gh.selectedRepo?.full_name === repoInput.trim()
                ? gh.selectedBranch
                : undefined
            );
          }}
          className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-12"
        >
          <div className="relative sm:col-span-6">
            <FolderGit2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#059669]" />
            <input
              type="text"
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder="owner/repo (e.g. vercel/next.js)"
              className="squircle-sm h-11 w-full border border-[#CFE4D8] bg-[#F8FCFA] pl-9 pr-3 text-sm text-[#0F1F18] placeholder:text-[#84A393] focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
            />
          </div>

          <div className="sm:col-span-3">
            <CustomSelect
              value={style}
              options={STYLE_OPTIONS}
              onChange={(v) => setStyle(v as ShieldStyle)}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="squircle-sm flex h-11 items-center justify-center gap-1.5 bg-[#059669] px-4 text-sm font-semibold text-white transition hover:bg-[#047857] disabled:opacity-60 sm:col-span-3"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            <span>{loading ? 'Scanning...' : 'Scan Repo'}</span>
          </button>
        </form>

        {error && (
          <div className="squircle-sm mb-4 border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626]">
            {error}
          </div>
        )}

        {/* Detected Badges Results */}
        <div className="flex-1 space-y-4 overflow-y-auto pr-1">
          {!result && !loading && !error && (
            <div className="squircle flex flex-col items-center justify-center border border-dashed border-[#CFE4D8] bg-[#F8FCFA] px-6 py-10 text-center">
              <Github className="mb-2 h-8 w-8 text-[#059669]" />
              <p className="text-sm font-semibold text-[#0F1F18]">
                Enter any GitHub repo above (or connect one in the header)
              </p>
              <p className="mt-1 text-xs text-[#527362]">
                Works for connected Private repos and any Public GitHub repository.
              </p>
            </div>
          )}

          {loading && (
            <div className="squircle flex flex-col items-center justify-center border border-[#E6F4EC] bg-[#F8FCFA] py-12 text-sm font-medium text-[#527362]">
              <Loader2 className="mb-2 h-7 w-7 animate-spin text-[#059669]" />
              Analyzing repository files &amp; dependencies...
            </div>
          )}

          {result && !loading && (
            <>
              {result.scannedFiles.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#3F5B4D]">
                    <FileCode2 className="h-3.5 w-3.5 text-[#059669]" />
                    Detected from:
                  </span>
                  {result.scannedFiles.map((f) => (
                    <span
                      key={f}
                      className="rounded-md border border-[#D5E9DD] bg-[#F2FBF6] px-2 py-0.5 font-code text-[11px] font-semibold text-[#065F46]"
                    >
                      {f}
                    </span>
                  ))}
                </div>
              )}

              {/* Dynamic Repo Badges */}
              {result.dynamicBadges.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#527362]">
                    Dynamic GitHub Badges ({result.dynamicBadges.length})
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {result.dynamicBadges.map((badge) => {
                      const active = selectedIds.has(badge.id);
                      const url = buildShieldImageUrl(applyStyle(badge));
                      return (
                        <button
                          key={badge.id}
                          type="button"
                          onClick={() => toggleBadge(badge.id)}
                          className={`squircle-sm flex items-center gap-2 border px-2.5 py-2 transition ${
                            active
                              ? 'border-[#10B981] bg-[#ECFDF5]'
                              : 'border-[#E2E8F0] bg-white opacity-55 hover:opacity-90'
                          }`}
                        >
                          <span
                            className={`flex h-4 w-4 items-center justify-center rounded border ${
                              active
                                ? 'border-[#059669] bg-[#059669] text-white'
                                : 'border-[#CBD5E1] bg-white'
                            }`}
                          >
                            {active && <Check className="h-3 w-3" />}
                          </span>
                          <img
                            src={url}
                            alt={badge.title}
                            className="max-h-6 select-none"
                            draggable={false}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Detected Tech Stack Badges */}
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#527362]">
                  Detected Tech Stack ({result.techBadges.length})
                </h3>
                {result.techBadges.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    No matching package/framework manifests found in this repository.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {result.techBadges.map((badge) => {
                      const active = selectedIds.has(badge.id);
                      const url = buildShieldImageUrl(applyStyle(badge));
                      return (
                        <button
                          key={badge.id}
                          type="button"
                          onClick={() => toggleBadge(badge.id)}
                          className={`squircle-sm flex items-center gap-2 border px-2.5 py-2 transition ${
                            active
                              ? 'border-[#10B981] bg-[#ECFDF5]'
                              : 'border-[#E2E8F0] bg-white opacity-55 hover:opacity-90'
                          }`}
                        >
                          <span
                            className={`flex h-4 w-4 items-center justify-center rounded border ${
                              active
                                ? 'border-[#059669] bg-[#059669] text-white'
                                : 'border-[#CBD5E1] bg-white'
                            }`}
                          >
                            {active && <Check className="h-3 w-3" />}
                          </span>
                          <img
                            src={url}
                            alt={badge.title}
                            className="max-h-6 select-none"
                            draggable={false}
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6F4EC] pt-4">
          <div className="flex items-center gap-2">
            {result && allBadges.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(new Set(allBadges.map((b) => b.id)))
                  }
                  className="text-xs font-semibold text-[#059669] hover:underline"
                >
                  Select All
                </button>
                <span className="text-[#CBD5E1]">·</span>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="text-xs font-semibold text-[#64748B] hover:underline"
                >
                  Clear
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="squircle-sm border border-[#CFE4D8] bg-white px-4 py-2 text-sm font-semibold text-[#3F5B4D] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={chosenBadges.length === 0}
              onClick={handleInsert}
              className="squircle-sm inline-flex items-center gap-1.5 bg-[#059669] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#047857] disabled:opacity-50"
            >
              <Github className="h-4 w-4" />
              Insert {chosenBadges.length} Badges
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
