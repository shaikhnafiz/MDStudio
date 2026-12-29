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
      <div className="squircle-sm border border-[#E5DEC9] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#78716C]">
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
              className="squircle-sm inline-flex items-center gap-2 border border-[#1C1917] border-b-[3px] bg-[#292524] px-3.5 py-2 text-xs font-bold text-[#FEF3C7] shadow-xs transition hover:bg-[#1C1917] active:translate-y-px"
            >
              <Github className="h-4 w-4 text-[#F6A612]" />
              Connect GitHub Repo
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setShowSetupInfo((v) => !v)}
              className="squircle-sm inline-flex items-center gap-2 border border-[#DFD6BF] border-b-[3px] bg-white px-3.5 py-2 text-xs font-bold text-[#57534E] transition hover:border-[#D98A0F] hover:text-[#1C1917]"
            >
              <Github className="h-4 w-4 text-[#D98A0F]" />
              Connect GitHub Repo
            </button>
          )}
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {/* User Badge */}
          <div className="squircle-sm hidden items-center gap-1.5 border border-[#E5DEC9] bg-[#FAF7F2] px-2.5 py-1.5 sm:inline-flex">
            <img
              src={gh.connectedUser.avatar_url}
              alt={gh.connectedUser.login}
              className="h-5 w-5 rounded-full border border-[#DFD6BF]"
            />
            <span className="text-xs font-semibold text-[#292524]">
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
              className="squircle-sm inline-flex items-center gap-2 border border-[#DDD4C0] border-b-[3px] bg-white px-3 py-1.5 text-xs font-bold text-[#1C1917] transition hover:border-[#D98A0F]"
            >
              {gh.selectedRepo ? (
                gh.selectedRepo.private ? (
                  <Lock className="h-3.5 w-3.5 text-[#D98A0F]" />
                ) : (
                  <Globe className="h-3.5 w-3.5 text-[#65A30D]" />
                )
              ) : (
                <FolderGit2 className="h-3.5 w-3.5 text-[#D98A0F]" />
              )}
              <span className="max-w-[180px] truncate">
                {gh.loadingRepos
                  ? 'Loading repos...'
                  : gh.selectedRepo
                    ? gh.selectedRepo.full_name
                    : 'Select Public / Private Repo'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[#78716C]" />
            </button>

            {repoDropdownOpen && (
              <div className="squircle absolute right-0 top-full z-50 mt-2 w-80 border border-[#DFD6BF] bg-[#FCF9F0] p-2.5 shadow-xl">
                <div className="relative mb-2">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A8A29E]" />
                  <input
                    type="text"
                    value={repoSearch}
                    onChange={(e) => setRepoSearch(e.target.value)}
                    placeholder="Search public or private repo..."
                    autoFocus
                    className="squircle-sm w-full border border-[#DDD4C0] bg-white py-1.5 pl-8 pr-3 text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#D98A0F] focus:outline-none"
                  />
                </div>

                <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
                  {filteredRepos.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#78716C]">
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
                              ? 'bg-[#FEF3C7] font-bold text-[#90620A]'
                              : 'text-[#292524] hover:bg-[#F3EDE0]'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            {repo.private ? (
                              <Lock className="h-3.5 w-3.5 shrink-0 text-[#D98A0F]" />
                            ) : (
                              <Globe className="h-3.5 w-3.5 shrink-0 text-[#65A30D]" />
                            )}
                            <span className="truncate">{repo.full_name}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <span className="rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold text-[#78716C]">
                              {repo.private ? 'Private' : 'Public'}
                            </span>
                            {active && <Check className="h-3.5 w-3.5 text-[#90620A]" />}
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
                className="squircle-sm inline-flex items-center gap-1.5 border border-[#E5DEC9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#57534E] hover:border-[#D98A0F] hover:text-[#1C1917]"
              >
                <GitBranch className="h-3.5 w-3.5 text-[#D98A0F]" />
                <span>{gh.selectedBranch}</span>
                <ChevronDown className="h-3 w-3" />
              </button>

              {branchDropdownOpen && (
                <div className="squircle absolute right-0 top-full z-50 mt-2 max-h-56 w-48 space-y-1 overflow-y-auto border border-[#DFD6BF] bg-[#FCF9F0] p-1.5 shadow-xl">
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
                          ? 'bg-[#FEF3C7] font-bold text-[#90620A]'
                          : 'text-[#292524] hover:bg-[#F3EDE0]'
                      }`}
                    >
                      <span className="truncate">{b}</span>
                      {b === gh.selectedBranch && <Check className="h-3.5 w-3.5" />}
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
                className="squircle-sm inline-flex items-center gap-1.5 border border-[#E5DEC9] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-semibold text-[#57534E] hover:border-[#D98A0F] hover:text-[#1C1917]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-[#65A30D] ${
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
              className="squircle-sm inline-flex items-center gap-1 border border-[#E5DEC9] bg-white p-1.5 text-xs font-semibold text-[#78716C] hover:border-[#DC2626]/40 hover:bg-[#FEF2F2] hover:text-[#DC2626]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </CustomTooltip>
        </div>
      )}

      {/* Compact Toast / Notice for Auth Errors or Success */}
      {(gh.authNotice || gh.error) && !showSetupInfo && (
        <div className="squircle absolute right-0 top-full z-50 mt-2 w-80 border border-[#D98A0F]/45 bg-[#FCF9F0] p-3.5 text-xs text-[#292524] shadow-xl sm:w-96">
          <div className="mb-1 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#90620A]">
              <Info className="h-4 w-4 text-[#D98A0F]" />
              {gh.error ? 'GitHub Sync Error' : 'GitHub Connection'}
            </span>
            <button
              type="button"
              onClick={clearGitHubNotice}
              className="rounded p-0.5 text-[#78716C] hover:text-[#1C1917]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="leading-relaxed text-[#57534E]">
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
            className="squircle w-full max-w-lg border border-[#DFD6BF] bg-[#FCF9F0] p-5 text-sm text-[#292524] shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between border-b border-[#EDE5D2] pb-2.5">
              <div className="flex items-center gap-2">
                <Github className="h-5 w-5 text-[#D98A0F]" />
                <h2 className="font-editorial text-lg font-bold text-[#1C1917]">
                  Enable 1-Click GitHub Login
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSetupInfo(false)}
                className="squircle-sm p-1 text-[#78716C] hover:bg-[#EFE8D5] hover:text-[#1C1917]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mb-3 text-xs leading-relaxed text-[#57534E]">
              GitHub OAuth keys are not added to Vercel yet. Complete these 3 quick steps once so users can connect both Public and Private GitHub repos:
            </p>

            <ol className="space-y-2.5 text-xs text-[#292524]">
              <li className="squircle-sm border border-[#E5DEC9] bg-white p-3">
                <p className="font-bold text-[#1C1917]">
                  1. Create a GitHub OAuth App
                </p>
                <p className="mt-1 text-[#57534E]">
                  Open{' '}
                  <a
                    href="https://github.com/settings/developers"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[#B4690E] underline"
                  >
                    GitHub Developer Settings
                  </a>{' '}
                  -&gt; <strong>OAuth Apps</strong> -&gt; <strong>New OAuth App</strong> and enter:
                </p>
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 rounded bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-[11px]">
                    <span className="truncate">
                      <strong>Homepage:</strong> https://mdstudiox.vercel.app
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText('home', 'https://mdstudiox.vercel.app')}
                      className="shrink-0 text-[#90620A] hover:text-[#1C1917]"
                    >
                      {copiedField === 'home' ? (
                        <Check className="h-3.5 w-3.5 text-[#65A30D]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-[11px]">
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
                      className="shrink-0 text-[#90620A] hover:text-[#1C1917]"
                    >
                      {copiedField === 'cb' ? (
                        <Check className="h-3.5 w-3.5 text-[#65A30D]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </li>

              <li className="squircle-sm border border-[#E5DEC9] bg-white p-3">
                <p className="font-bold text-[#1C1917]">
                  2. Add Environment Variables in Vercel
                </p>
                <p className="mt-1 text-[#57534E]">
                  In Vercel Project -&gt; <strong>Settings -&gt; Environment Variables</strong>, add{' '}
                  <code className="rounded bg-[#FAF7F2] px-1 py-0.5 text-[#90620A]">
                    GITHUB_CLIENT_ID
                  </code>{' '}
                  and{' '}
                  <code className="rounded bg-[#FAF7F2] px-1 py-0.5 text-[#90620A]">
                    GITHUB_CLIENT_SECRET
                  </code>
                  .
                </p>
              </li>

              <li className="squircle-sm border border-[#E5DEC9] bg-white p-3">
                <p className="font-bold text-[#1C1917]">
                  3. Redeploy Vercel Project
                </p>
                <p className="mt-1 text-[#57534E]">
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
