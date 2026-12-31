import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  FileCode2,
  FolderGit2,
  GitBranch,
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

interface BadgeToggleChipProps {
  badge: ShieldItem;
  active: boolean;
  style: ShieldStyle;
  onToggle: (id: string) => void;
}

const BadgeToggleChip: React.FC<BadgeToggleChipProps> = ({
  badge,
  active,
  style,
  onToggle,
}) => {
  const url = buildShieldImageUrl({ ...badge, style });
  return (
    <button
      type="button"
      onClick={() => onToggle(badge.id)}
      title={badge.title}
      className={`squircle-sm flex items-center gap-2 border px-2.5 py-2 transition ${
        active
          ? 'border-[#10B981] bg-[#ECFDF5]'
          : 'border-[#E2E8F0] bg-white opacity-60 hover:opacity-95'
      }`}
    >
      <span
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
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
};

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
  const [showOptionalStats, setShowOptionalStats] = useState(false);
  const [showLanguagePercent, setShowLanguagePercent] = useState(true);
  const [showScannedFiles, setShowScannedFiles] = useState(false);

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
      const recommendedIds = new Set<string>([
        ...detected.dynamicBadges.map((b) => b.id),
        ...detected.techBadges.map((b) => b.id),
      ]);
      setSelectedIds(recommendedIds);
      setShowOptionalStats(false);
      setShowScannedFiles(false);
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

  const toggleBatch = (badges: ShieldItem[]) => {
    const allSelected = badges.every((b) => selectedIds.has(b.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const b of badges) {
        if (allSelected) next.delete(b.id);
        else next.add(b.id);
      }
      return next;
    });
  };

  const applyBadgeOptions = (item: ShieldItem): ShieldItem => {
    const pct = showLanguagePercent ? result?.badgePercentMap[item.id] : undefined;
    return {
      ...item,
      style,
      ...(pct ? { message: pct } : {}),
    };
  };

  const recommendedBadges = result
    ? [...result.dynamicBadges, ...result.techBadges]
    : [];
  const allBadges = result
    ? [
        ...result.dynamicBadges,
        ...result.optionalDynamicBadges,
        ...result.techBadges,
      ]
    : [];
  const chosenBadges = allBadges
    .filter((b) => selectedIds.has(b.id))
    .map(applyBadgeOptions);

  const selectedOptionalCount = result
    ? result.optionalDynamicBadges.filter((b) => selectedIds.has(b.id)).length
    : 0;

  const topLanguages = result ? result.languageBreakdown.slice(0, 6) : [];
  const otherLangPercent =
    result && result.languageBreakdown.length > 6
      ? Math.max(
          0,
          Math.round(
            (100 - topLanguages.reduce((sum, l) => sum + l.percent, 0)) * 10
          ) / 10
        )
      : 0;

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
              Detect languages, tech stack, and GitHub stats from any repository.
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
              Analyzing repository languages, files &amp; dependencies...
            </div>
          )}

          {result && !loading && (
            <>
              {/* Repo Summary + Warnings */}
              {result.warnings.length > 0 && (
                <div className="squircle-sm flex items-start gap-2 border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs font-medium text-[#92400E]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                  <div className="space-y-0.5">
                    {result.warnings.map((w, i) => (
                      <p key={i}>{w}</p>
                    ))}
                  </div>
                </div>
              )}

              {/* Scanned Branch & Compact File Count */}
              <div className="space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-code text-[11px] font-semibold text-[#065F46]">
                    <GitBranch className="h-3 w-3" />
                    {result.repoFullName}@{result.branch}
                  </span>
                  {result.scannedFiles.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowScannedFiles((v) => !v)}
                      title={result.scannedFiles.join(', ')}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FCFA] px-2 py-0.5 text-[11px] font-medium text-[#527362] transition hover:border-[#CFE4D8] hover:text-[#065F46]"
                    >
                      <FileCode2 className="h-3 w-3 text-[#059669]" />
                      <span>
                        {result.scannedFiles.length}{' '}
                        {result.scannedFiles.length === 1 ? 'file' : 'files'} scanned
                      </span>
                    </button>
                  )}
                </div>
                {showScannedFiles && result.scannedFiles.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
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
              </div>

              {/* Language Breakdown Bar */}
              {topLanguages.length > 0 && (
                <div className="squircle-sm border border-[#E6F4EC] bg-[#F8FCFA] p-3">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#527362]">
                    <span>Repository Languages</span>
                    <span>{result.languageBreakdown.length} detected</span>
                  </div>
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                    {topLanguages.map((lang) => (
                      <div
                        key={lang.name}
                        style={{
                          width: `${Math.max(lang.percent, 0.8)}%`,
                          backgroundColor: lang.color,
                        }}
                        title={`${lang.name}: ${lang.percent}%`}
                      />
                    ))}
                    {otherLangPercent > 0 && (
                      <div
                        style={{
                          width: `${otherLangPercent}%`,
                          backgroundColor: '#94A3B8',
                        }}
                        title={`Other: ${otherLangPercent}%`}
                      />
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                    {topLanguages.map((lang) => (
                      <span
                        key={lang.name}
                        className="inline-flex items-center gap-1.5 text-xs text-[#334155]"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: lang.color }}
                        />
                        <span className="font-semibold text-[#0F1F18]">
                          {lang.name}
                        </span>
                        <span className="text-[#64748B]">{lang.percent}%</span>
                      </span>
                    ))}
                    {otherLangPercent > 0 && (
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#94A3B8]" />
                        <span>Other {otherLangPercent}%</span>
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Core Dynamic Repo Badges */}
              {result.dynamicBadges.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#527362]">
                      Dynamic GitHub Badges ({result.dynamicBadges.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => toggleBatch(result.dynamicBadges)}
                      className="text-[11px] font-semibold text-[#059669] hover:underline"
                    >
                      {result.dynamicBadges.every((b) => selectedIds.has(b.id))
                        ? 'Deselect'
                        : 'Select all'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {result.dynamicBadges.map((badge) => (
                      <BadgeToggleChip
                        key={badge.id}
                        badge={badge}
                        active={selectedIds.has(badge.id)}
                        style={style}
                        onToggle={toggleBadge}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Optional Dynamic Repo Stats */}
              {result.optionalDynamicBadges.length > 0 && (
                <div className="squircle-sm border border-[#E6F4EC] bg-[#F8FCFA]/60 px-3 py-2.5">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setShowOptionalStats((v) => !v)}
                      className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#527362] hover:text-[#065F46]"
                    >
                      {showOptionalStats ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                      <span>
                        More Repo Stats ({result.optionalDynamicBadges.length})
                      </span>
                      {selectedOptionalCount > 0 && (
                        <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold normal-case text-[#065F46]">
                          {selectedOptionalCount} selected
                        </span>
                      )}
                    </button>
                    {showOptionalStats && (
                      <button
                        type="button"
                        onClick={() => toggleBatch(result.optionalDynamicBadges)}
                        className="text-[11px] font-semibold text-[#059669] hover:underline"
                      >
                        {result.optionalDynamicBadges.every((b) =>
                          selectedIds.has(b.id)
                        )
                          ? 'Deselect'
                          : 'Select all'}
                      </button>
                    )}
                  </div>
                  {showOptionalStats && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {result.optionalDynamicBadges.map((badge) => (
                        <BadgeToggleChip
                          key={badge.id}
                          badge={badge}
                          active={selectedIds.has(badge.id)}
                          style={style}
                          onToggle={toggleBadge}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Categorized Tech Stack Badges */}
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#527362]">
                  Detected Tech Stack ({result.techBadges.length})
                </h3>
                {result.techGroups.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    No matching package/framework manifests or languages found in this repository.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {result.techGroups.map((group) => (
                      <div key={group.category}>
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#3F5B4D]">
                            {group.category}{' '}
                            <span className="text-[#84A393]">
                              ({group.badges.length})
                            </span>
                          </span>
                          <div className="flex items-center gap-2.5">
                            {group.category === 'Language' &&
                              Object.keys(result.badgePercentMap).length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setShowLanguagePercent((v) => !v)
                                  }
                                  className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold transition ${
                                    showLanguagePercent
                                      ? 'border-[#10B981] bg-[#ECFDF5] text-[#065F46]'
                                      : 'border-[#CBD5E1] bg-white text-[#64748B] hover:text-[#334155]'
                                  }`}
                                >
                                  {showLanguagePercent ? 'Showing %' : 'Show %'}
                                </button>
                              )}
                            <button
                              type="button"
                              onClick={() => toggleBatch(group.badges)}
                              className="text-[11px] font-semibold text-[#059669] hover:underline"
                            >
                              {group.badges.every((b) => selectedIds.has(b.id))
                                ? 'Deselect'
                                : 'Select'}
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {group.badges.map((badge) => (
                            <BadgeToggleChip
                              key={badge.id}
                              badge={applyBadgeOptions(badge)}
                              active={selectedIds.has(badge.id)}
                              style={style}
                              onToggle={toggleBadge}
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6F4EC] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {result && allBadges.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(new Set(recommendedBadges.map((b) => b.id)))
                  }
                  className="text-xs font-semibold text-[#059669] hover:underline"
                >
                  Select Recommended
                </button>
                <span className="text-[#CBD5E1]">·</span>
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
