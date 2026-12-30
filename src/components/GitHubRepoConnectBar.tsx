import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  FolderGit2,
  GitBranch,
  Github,
  Globe,
  Info,
  Lock,
  LogOut,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  clearGitHubNotice,
  disconnectGitHub,
  GitHubRepoSummary,
  refreshRepoTree,
  selectGitHubRepo,
  useGitHubRepoState,
} from '../utils/githubRepoStore';
import { CustomTooltip } from './ui/CustomTooltip';

export const GitHubRepoConnectBar: React.FC = () => {
  const gh = useGitHubRepoState();
  const [repoDropdownOpen, setRepoDropdownOpen] = useState(false);
  const [branchDropdownOpen, setBranchDropdownOpen] = useState(false);
  const [repoSearch, setRepoSearch] = useState('');
  const [showSetupInfo, setShowSetupInfo] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const copyText = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1600);
  };

  const repoMenuRef = useRef<HTMLDivElement | null>(null);
  const branchMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (repoMenuRef.current && !repoMenuRef.current.contains(e.target as Node)) {
        setRepoDropdownOpen(false);
      }
      if (branchMenuRef.current && !branchMenuRef.current.contains(e.target as Node)) {
        setBranchDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const filteredRepos = useMemo(() => {
    const q = repoSearch.trim().toLowerCase();
    if (!q) return gh.repos;
    return gh.repos.filter((r) => r.full_name.toLowerCase().includes(q));
  }, [gh.repos, repoSearch]);

  const handleSelectRepo = async (repo: GitHubRepoSummary) => {
    setRepoDropdownOpen(false);
    setRepoSearch('');
    await selectGitHubRepo(repo);
  };

  if (gh.loadingSession) {
    return (
      <div className="squircle-sm border border-[#CFE4D8] bg-[#F8FCFA] px-3.5 py-2 text-sm font-medium text-[#527362]">
        Checking GitHub...
      </div>
    );
  }

  return (
    <div className="relative flex flex-wrap items-center gap-2.5">
      {!gh.connectedUser ? (
        <>
          {gh.configured ? (
            <a
              href="/api/github/login"
              className="squircle-btn inline-flex min-h-[40px] items-center gap-2 bg-[#064E3B] px-4 py-2 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.22)] transition hover:bg-[#047857] active:scale-[0.98]"
            >
              <Github className="h-4 w-4 text-[#A3E635]" />
              Connect GitHub Repo
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setShowSetupInfo((v) => !v)}
              className="squircle-btn inline-flex min-h-[40px] items-center gap-2 border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-semibold text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-[#10B981] hover:bg-[#ECFDF5] hover:text-[#065F46] active:scale-[0.98]"
            >
              <Github className="h-4 w-4 text-[#059669]" />
              Connect GitHub Repo
            </button>
          )}
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {/* User Badge */}
          <div className="squircle-btn hidden min-h-[40px] items-center gap-2 border border-[#CFE4D8] bg-[#F2FBF6] px-3 py-1.5 sm:inline-flex">
            <img
              src={gh.connectedUser.avatar_url}
              alt={gh.connectedUser.login}
              className="h-5 w-5 rounded-full border border-[#A7F3D0]"
            />
            <span className="max-w-[130px] truncate text-sm font-semibold text-[#064E3B]">
              @{gh.connectedUser.login}
            </span>
          </div>

          {/* Searchable Repo Picker */}
          <div ref={repoMenuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setRepoDropdownOpen((v) => !v);
                setBranchDropdownOpen(false);
              }}
              className="squircle-btn inline-flex min-h-[40px] items-center gap-2 border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-semibold text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-[#10B981] hover:bg-[#ECFDF5] hover:text-[#065F46]"
            >
              {gh.selectedRepo ? (
                gh.selectedRepo.private ? (
                  <Lock className="h-4 w-4 text-[#059669]" />
                ) : (
                  <Globe className="h-4 w-4 text-[#65A30D]" />
                )
              ) : (
                <FolderGit2 className="h-4 w-4 text-[#059669]" />
              )}
              <span className="max-w-[180px] truncate">
                {gh.loadingRepos
                  ? 'Loading repos...'
                  : gh.selectedRepo
                    ? gh.selectedRepo.full_name
                    : 'Select Public / Private Repo'}
              </span>
              <ChevronDown className="h-4 w-4 text-[#527362]" />
            </button>

            {repoDropdownOpen && (
              <div className="squircle absolute right-0 top-full z-50 mt-2 w-88 max-w-[calc(100vw-2rem)] border border-[#CFE4D8] bg-white p-3 shadow-[0_16px_40px_-10px_rgba(6,78,59,0.2)]">
                <div className="relative mb-2.5">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#648071]" />
                  <input
                    type="text"
                    value={repoSearch}
                    onChange={(e) => setRepoSearch(e.target.value)}
                    placeholder="Search public or private repo..."
                    autoFocus
                    className="squircle-sm w-full border border-[#CFE4D8] bg-[#F8FCFA] py-2 pl-9 pr-3 text-sm text-[#0F1F18] placeholder:text-[#84A393] focus:border-[#059669] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
                  {filteredRepos.length === 0 ? (
                    <p className="py-5 text-center text-sm text-[#527362]">
                      No repositories found.
                    </p>
                  ) : (
                    filteredRepos.map((repo) => {
                      const active = gh.selectedRepo?.id === repo.id;
                      return (
                        <button
                          key={repo.id}
                          type="button"
                          onClick={() => handleSelectRepo(repo)}
                          className={`squircle-sm flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition ${
                            active
                              ? 'bg-[#DCFCE7] font-semibold text-[#065F46]'
                              : 'text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            {repo.private ? (
                              <Lock className="h-4 w-4 shrink-0 text-[#059669]" />
                            ) : (
                              <Globe className="h-4 w-4 shrink-0 text-[#65A30D]" />
                            )}
                            <span className="truncate">{repo.full_name}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                active
                                  ? 'bg-white text-[#065F46]'
                                  : 'bg-[#F2FBF6] text-[#3F5B4D]'
                              }`}
                            >
                              {repo.private ? 'Private' : 'Public'}
                            </span>
                            {active && <Check className="h-4 w-4 text-[#059669]" />}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Branch Selector */}
          {gh.selectedRepo && (
            <div ref={branchMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setBranchDropdownOpen((v) => !v);
                  setRepoDropdownOpen(false);
                }}
                className="squircle-btn inline-flex min-h-[40px] items-center gap-1.5 border border-[#CBD5E1] bg-white px-3 py-2 text-sm font-semibold text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-[#10B981] hover:bg-[#ECFDF5] hover:text-[#065F46]"
              >
                <GitBranch className="h-4 w-4 shrink-0 text-[#059669]" />
                <span className="max-w-[120px] truncate">{gh.selectedBranch}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#527362]" />
              </button>

              {branchDropdownOpen && (
                <div className="squircle absolute right-0 top-full z-50 mt-2 max-h-60 w-52 space-y-1 overflow-y-auto border border-[#CFE4D8] bg-white p-1.5 shadow-[0_16px_40px_-10px_rgba(6,78,59,0.2)]">
                  {(gh.branches.length > 0 ? gh.branches : [gh.selectedBranch]).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={async () => {
                        setBranchDropdownOpen(false);
                        if (gh.selectedRepo) {
                          await selectGitHubRepo(gh.selectedRepo, b);
                        }
                      }}
                      className={`squircle-sm flex w-full items-center justify-between px-3 py-2 text-left text-sm transition ${
                        b === gh.selectedBranch
                          ? 'bg-[#DCFCE7] font-semibold text-[#065F46]'
                          : 'text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]'
                      }`}
                    >
                      <span className="truncate">{b}</span>
                      {b === gh.selectedBranch && <Check className="h-4 w-4 text-[#059669]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Image count pill + refresh */}
          {gh.selectedRepo && (
            <CustomTooltip
              position="bottom"
              label={
                gh.loadingTree
                  ? 'Scanning repo images...'
                  : `${gh.repoImages.length} images indexed (click to refresh)`
              }
            >
              <button
                type="button"
                onClick={() => {
                  if (gh.selectedRepo && gh.token) {
                    refreshRepoTree(gh.selectedRepo, gh.selectedBranch, gh.token);
                  }
                }}
                className="squircle-btn inline-flex min-h-[40px] items-center gap-1.5 border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-[#065F46] transition hover:border-[#10B981] hover:bg-[#DCFCE7]"
              >
                <RefreshCw
                  className={`h-4 w-4 text-[#059669] ${
                    gh.loadingTree ? 'animate-spin' : ''
                  }`}
                />
                <span>{gh.loadingTree ? 'Syncing...' : `${gh.repoImages.length} imgs`}</span>
              </button>
            </CustomTooltip>
          )}

          {/* Disconnect */}
          <CustomTooltip position="bottom" label="Disconnect GitHub">
            <button
              type="button"
              onClick={disconnectGitHub}
              className="squircle-btn inline-flex min-h-[40px] w-10 items-center justify-center border border-[#E2E8F0] bg-white p-2 text-sm font-medium text-[#527362] transition hover:border-[#FCA5A5] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </CustomTooltip>
        </div>
      )}

      {/* Clean Readable Notification Card */}
      {(gh.authNotice || gh.error) && !showSetupInfo && (
        <div
          className={`squircle absolute right-0 top-full z-50 mt-2.5 w-88 max-w-[calc(100vw-2rem)] border p-4 shadow-[0_16px_40px_-10px_rgba(6,78,59,0.22)] sm:w-96 ${
            gh.error
              ? 'border-[#FECACA] bg-white text-[#0F1F18]'
              : 'border-[#A7F3D0] bg-white text-[#0F1F18]'
          }`}
        >
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-2 text-sm font-bold ${
                gh.error ? 'text-[#DC2626]' : 'text-[#065F46]'
              }`}
            >
              <Info className="h-4 w-4 shrink-0" />
              {gh.error ? 'GitHub Sync Error' : 'GitHub Connected'}
            </span>
            <button
              type="button"
              onClick={clearGitHubNotice}
              className="squircle-sm p-1 text-[#527362] hover:bg-[#F2FBF6] hover:text-[#0F1F18]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-sm leading-relaxed text-[#3F5B4D]">
            {gh.error || gh.authNotice}
          </p>
        </div>
      )}

      {/* Clean Centered Modal for One-Time Vercel GitHub OAuth Setup */}
      {showSetupInfo && (
        <div
          onClick={() => setShowSetupInfo(false)}
          className="fixed inset-0 z-50 flex min-h-screen items-center justify-center bg-[#064E3B]/25 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="squircle w-full max-w-lg border border-[#CFE4D8] bg-white p-6 text-sm text-[#0F1F18] shadow-[0_24px_60px_-12px_rgba(6,78,59,0.25)]"
          >
            <div className="mb-3 flex items-center justify-between border-b border-[#E6F4EC] pb-3">
              <div className="flex items-center gap-2.5">
                <Github className="h-5 w-5 text-[#059669]" />
                <h2 className="font-editorial text-lg font-bold text-[#0F1F18]">
                  Enable 1-Click GitHub Login
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSetupInfo(false)}
                className="squircle-sm p-1.5 text-[#527362] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mb-3 text-sm leading-relaxed text-[#3F5B4D]">
              GitHub OAuth keys are not added to Vercel yet. Complete these 3 quick steps once so users can connect both Public and Private GitHub repos:
            </p>

            <ol className="space-y-2.5 text-sm text-[#0F1F18]">
              <li className="squircle-sm border border-[#D5E9DD] bg-[#F8FCFA] p-3.5">
                <p className="font-semibold text-[#064E3B]">
                  1. Create a GitHub OAuth App
                </p>
                <p className="mt-1 text-xs text-[#3F5B4D]">
                  Open{' '}
                  <a
                    href="https://github.com/settings/developers"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[#059669] underline"
                  >
                    GitHub Developer Settings
                  </a>{' '}
                  -&gt; <strong>OAuth Apps</strong> -&gt; <strong>New OAuth App</strong> and enter:
                </p>
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[#D5E9DD] bg-white px-3 py-2 font-mono text-xs">
                    <span className="truncate">
                      <strong>Homepage:</strong> https://mdstudiox.vercel.app
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText('home', 'https://mdstudiox.vercel.app')}
                      className="shrink-0 text-[#059669] hover:text-[#064E3B]"
                    >
                      {copiedField === 'home' ? (
                        <Check className="h-4 w-4 text-[#65A30D]" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[#D5E9DD] bg-white px-3 py-2 font-mono text-xs">
                    <span className="truncate">
                      <strong>Callback:</strong> https://mdstudiox.vercel.app/api/github/callback
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          'cb',
                          'https://mdstudiox.vercel.app/api/github/callback'
                        )
                      }
                      className="shrink-0 text-[#059669] hover:text-[#064E3B]"
                    >
                      {copiedField === 'cb' ? (
                        <Check className="h-4 w-4 text-[#65A30D]" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </li>

              <li className="squircle-sm border border-[#D5E9DD] bg-[#F8FCFA] p-3.5">
                <p className="font-semibold text-[#064E3B]">
                  2. Add Environment Variables in Vercel
                </p>
                <p className="mt-1 text-xs text-[#3F5B4D]">
                  In Vercel Project -&gt; <strong>Settings -&gt; Environment Variables</strong>, add{' '}
                  <code className="rounded bg-white px-1.5 py-0.5 text-[#047857] ring-1 ring-[#D5E9DD]">
                    GITHUB_CLIENT_ID
                  </code>{' '}
                  and{' '}
                  <code className="rounded bg-white px-1.5 py-0.5 text-[#047857] ring-1 ring-[#D5E9DD]">
                    GITHUB_CLIENT_SECRET
                  </code>
                  .
                </p>
              </li>

              <li className="squircle-sm border border-[#D5E9DD] bg-[#F8FCFA] p-3.5">
                <p className="font-semibold text-[#064E3B]">
                  3. Redeploy Vercel Project
                </p>
                <p className="mt-1 text-xs text-[#3F5B4D]">
                  Click <strong>Redeploy</strong> in Vercel Deployments, then refresh MDStudio.
                </p>
              </li>
            </ol>
          </div>
        </div>
      )}
    </div>
  );
};
