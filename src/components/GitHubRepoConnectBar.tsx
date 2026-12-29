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
      <div className="squircle-sm border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-1.5 text-xs font-medium text-[#71717A]">
        Checking GitHub...
      </div>
    );
  }

  return (
    <div className="relative flex flex-wrap items-center gap-2">
      {!gh.connectedUser ? (
        <>
          {gh.configured ? (
            <a
              href="/api/github/login"
              className="squircle-sm inline-flex items-center gap-2 bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#27272A] active:scale-[0.98]"
            >
              <Github className="h-3.5 w-3.5 text-[#F59E0B]" />
              Connect GitHub Repo
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setShowSetupInfo((v) => !v)}
              className="squircle-sm inline-flex items-center gap-2 border border-[#E4E4E7] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#18181B] shadow-2xs transition hover:border-[#D4D4D8] hover:bg-[#FAFAFA] active:scale-[0.98]"
            >
              <Github className="h-3.5 w-3.5 text-[#D97706]" />
              Connect GitHub Repo
            </button>
          )}
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {/* User Badge */}
          <div className="squircle-sm hidden items-center gap-1.5 border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1 sm:inline-flex">
            <img
              src={gh.connectedUser.avatar_url}
              alt={gh.connectedUser.login}
              className="h-5 w-5 rounded-full border border-[#E4E4E7]"
            />
            <span className="text-xs font-medium text-[#18181B]">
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
              className="squircle-sm inline-flex items-center gap-2 border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-semibold text-[#18181B] shadow-2xs transition hover:border-[#D4D4D8] hover:bg-[#FAFAFA]"
            >
              {gh.selectedRepo ? (
                gh.selectedRepo.private ? (
                  <Lock className="h-3.5 w-3.5 text-[#D97706]" />
                ) : (
                  <Globe className="h-3.5 w-3.5 text-[#16A34A]" />
                )
              ) : (
                <FolderGit2 className="h-3.5 w-3.5 text-[#D97706]" />
              )}
              <span className="max-w-[180px] truncate">
                {gh.loadingRepos
                  ? 'Loading repos...'
                  : gh.selectedRepo
                    ? gh.selectedRepo.full_name
                    : 'Select Public / Private Repo'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[#71717A]" />
            </button>

            {repoDropdownOpen && (
              <div className="squircle absolute right-0 top-full z-50 mt-2 w-80 border border-[#E4E4E7] bg-white p-2.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.14)]">
                <div className="relative mb-2">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A1A1AA]" />
                  <input
                    type="text"
                    value={repoSearch}
                    onChange={(e) => setRepoSearch(e.target.value)}
                    placeholder="Search public or private repo..."
                    autoFocus
                    className="squircle-sm w-full border border-[#E4E4E7] bg-[#FAFAFA] py-1.5 pl-8 pr-3 text-xs text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#D97706] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
                  {filteredRepos.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#71717A]">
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
                          className={`squircle-sm flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-xs transition ${
                            active
                              ? 'bg-[#FEF3C7]/70 font-semibold text-[#92400E]'
                              : 'text-[#18181B] hover:bg-[#F4F4F5]'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            {repo.private ? (
                              <Lock className="h-3.5 w-3.5 shrink-0 text-[#D97706]" />
                            ) : (
                              <Globe className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                            )}
                            <span className="truncate">{repo.full_name}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <span className="rounded bg-[#F4F4F5] px-1.5 py-0.5 text-[10px] font-medium text-[#71717A]">
                              {repo.private ? 'Private' : 'Public'}
                            </span>
                            {active && <Check className="h-3.5 w-3.5 text-[#D97706]" />}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Branch Selector (when repo selected) */}
          {gh.selectedRepo && (
            <div ref={branchMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setBranchDropdownOpen((v) => !v);
                  setRepoDropdownOpen(false);
                }}
                className="squircle-sm inline-flex items-center gap-1.5 border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#52525B] shadow-2xs hover:border-[#D4D4D8] hover:text-[#18181B]"
              >
                <GitBranch className="h-3.5 w-3.5 text-[#D97706]" />
                <span>{gh.selectedBranch}</span>
                <ChevronDown className="h-3 w-3" />
              </button>

              {branchDropdownOpen && (
                <div className="squircle absolute right-0 top-full z-50 mt-2 max-h-56 w-48 space-y-1 overflow-y-auto border border-[#E4E4E7] bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.14)]">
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
                      className={`squircle-sm flex w-full items-center justify-between px-2.5 py-1.5 text-left text-xs ${
                        b === gh.selectedBranch
                          ? 'bg-[#FEF3C7]/70 font-semibold text-[#92400E]'
                          : 'text-[#18181B] hover:bg-[#F4F4F5]'
                      }`}
                    >
                      <span className="truncate">{b}</span>
                      {b === gh.selectedBranch && <Check className="h-3.5 w-3.5 text-[#D97706]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Image count pill + refresh */}
          {gh.selectedRepo && (
            <CustomTooltip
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
                className="squircle-sm inline-flex items-center gap-1.5 border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1.5 text-xs font-medium text-[#52525B] hover:border-[#D4D4D8] hover:bg-white hover:text-[#18181B]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-[#16A34A] ${
                    gh.loadingTree ? 'animate-spin' : ''
                  }`}
                />
                <span>{gh.loadingTree ? 'Syncing...' : `${gh.repoImages.length} imgs`}</span>
              </button>
            </CustomTooltip>
          )}

          {/* Disconnect */}
          <CustomTooltip label="Disconnect GitHub">
            <button
              type="button"
              onClick={disconnectGitHub}
              className="squircle-sm inline-flex items-center gap-1 border border-[#E4E4E7] bg-white p-1.5 text-xs font-medium text-[#71717A] hover:border-[#DC2626]/30 hover:bg-[#FEF2F2] hover:text-[#DC2626]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </CustomTooltip>
        </div>
      )}

      {/* Compact Toast / Notice for Auth Errors or Success */}
      {(gh.authNotice || gh.error) && !showSetupInfo && (
        <div className="squircle absolute right-0 top-full z-50 mt-2 w-80 border border-[#E4E4E7] bg-white p-3.5 text-xs text-[#18181B] shadow-[0_12px_32px_-8px_rgba(0,0,0,0.14)] sm:w-96">
          <div className="mb-1 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#B45309]">
              <Info className="h-4 w-4 text-[#D97706]" />
              {gh.error ? 'GitHub Sync Error' : 'GitHub Connection'}
            </span>
            <button
              type="button"
              onClick={clearGitHubNotice}
              className="rounded p-0.5 text-[#71717A] hover:text-[#18181B]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="leading-relaxed text-[#52525B]">
            {gh.error || gh.authNotice}
          </p>
        </div>
      )}

      {/* Clean Centered Modal for One-Time Vercel GitHub OAuth Setup */}
      {showSetupInfo && (
        <div
          onClick={() => setShowSetupInfo(false)}
          className="fixed inset-0 z-50 flex min-h-screen items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="squircle w-full max-w-lg border border-[#E4E4E7] bg-white p-5 text-sm text-[#18181B] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.2)]"
          >
            <div className="mb-3 flex items-center justify-between border-b border-[#F4F4F5] pb-2.5">
              <div className="flex items-center gap-2">
                <Github className="h-5 w-5 text-[#D97706]" />
                <h2 className="font-editorial text-lg font-bold text-[#111827]">
                  Enable 1-Click GitHub Login
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSetupInfo(false)}
                className="squircle-sm p-1 text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mb-3 text-xs leading-relaxed text-[#52525B]">
              GitHub OAuth keys are not added to Vercel yet. Complete these 3 quick steps once so users can connect both Public and Private GitHub repos:
            </p>

            <ol className="space-y-2.5 text-xs text-[#18181B]">
              <li className="squircle-sm border border-[#E4E4E7] bg-[#FAFAFA] p-3">
                <p className="font-semibold text-[#111827]">
                  1. Create a GitHub OAuth App
                </p>
                <p className="mt-1 text-[#52525B]">
                  Open{' '}
                  <a
                    href="https://github.com/settings/developers"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[#D97706] underline"
                  >
                    GitHub Developer Settings
                  </a>{' '}
                  -&gt; <strong>OAuth Apps</strong> -&gt; <strong>New OAuth App</strong> and enter:
                </p>
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 rounded border border-[#E4E4E7] bg-white px-2.5 py-1.5 font-mono text-[11px]">
                    <span className="truncate">
                      <strong>Homepage:</strong> https://mdstudiox.vercel.app
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText('home', 'https://mdstudiox.vercel.app')}
                      className="shrink-0 text-[#52525B] hover:text-[#18181B]"
                    >
                      {copiedField === 'home' ? (
                        <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded border border-[#E4E4E7] bg-white px-2.5 py-1.5 font-mono text-[11px]">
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
                      className="shrink-0 text-[#52525B] hover:text-[#18181B]"
                    >
                      {copiedField === 'cb' ? (
                        <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </li>

              <li className="squircle-sm border border-[#E4E4E7] bg-[#FAFAFA] p-3">
                <p className="font-semibold text-[#111827]">
                  2. Add Environment Variables in Vercel
                </p>
                <p className="mt-1 text-[#52525B]">
                  In Vercel Project -&gt; <strong>Settings -&gt; Environment Variables</strong>, add{' '}
                  <code className="rounded bg-white px-1 py-0.5 text-[#B45309] ring-1 ring-[#E4E4E7]">
                    GITHUB_CLIENT_ID
                  </code>{' '}
                  and{' '}
                  <code className="rounded bg-white px-1 py-0.5 text-[#B45309] ring-1 ring-[#E4E4E7]">
                    GITHUB_CLIENT_SECRET
                  </code>
                  .
                </p>
              </li>

              <li className="squircle-sm border border-[#E4E4E7] bg-[#FAFAFA] p-3">
                <p className="font-semibold text-[#111827]">
                  3. Redeploy Vercel Project
                </p>
                <p className="mt-1 text-[#52525B]">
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
