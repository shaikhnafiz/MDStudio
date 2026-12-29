import { useEffect, useState } from 'react';
import { getLocalPreview, registerLocalPreview } from './localPreviewStore';

export interface GitHubUser {
  login: string;
  name: string;
  avatar_url: string;
}

export interface GitHubRepoSummary {
  id: number;
  full_name: string;
  name: string;
  owner: { login: string };
  private: boolean;
  default_branch: string;
  updated_at: string;
}

export interface GitHubRepoImage {
  path: string;
  sha: string;
  size: number;
  folder: string;
  name: string;
}

export interface GitHubRepoState {
  configured: boolean;
  loadingSession: boolean;
  loadingRepos: boolean;
  loadingTree: boolean;
  connectedUser: GitHubUser | null;
  token: string | null;
  repos: GitHubRepoSummary[];
  selectedRepo: GitHubRepoSummary | null;
  selectedBranch: string;
  branches: string[];
  repoImages: GitHubRepoImage[];
  error: string | null;
  authNotice: string | null;
}

const SELECTED_REPO_KEY = 'mdstudio_selected_repo_v1';
const IMAGE_EXT_REGEX = /\.(png|jpe?g|gif|webp|svg|avif)$/i;

let state: GitHubRepoState = {
  configured: true,
  loadingSession: true,
  loadingRepos: false,
  loadingTree: false,
  connectedUser: null,
  token: null,
  repos: [],
  selectedRepo: null,
  selectedBranch: 'main',
  branches: [],
  repoImages: [],
  error: null,
  authNotice: null,
};

const listeners = new Set<() => void>();
const inflightBlobFetches = new Map<string, Promise<string | null>>();
let sessionInitialized = false;

function setState(patch: Partial<GitHubRepoState>) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}

export function getGitHubRepoState(): GitHubRepoState {
  return state;
}

export function useGitHubRepoState(): GitHubRepoState {
  const [snap, setSnap] = useState<GitHubRepoState>(state);
  useEffect(() => {
    const fn = () => setSnap(state);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
  return snap;
}

function getMimeType(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.avif')) return 'image/avif';
  return 'application/octet-stream';
}

function normalizeRepoRelPath(raw: string): string {
  let cleaned = raw.trim().replace(/^\.?\//, '');
  try {
    cleaned = decodeURI(cleaned);
  } catch {
    // keep original
  }
  return cleaned;
}

export function registerPublicRepoImageUrls(
  repo: GitHubRepoSummary,
  branch: string,
  images: GitHubRepoImage[]
) {
  if (repo.private) return;
  for (const img of images) {
    const rawUrl = `https://raw.githubusercontent.com/${repo.full_name}/${encodeURIComponent(branch)}/${encodeURI(img.path)}`;
    registerLocalPreview(`./${img.path}`, rawUrl);
    registerLocalPreview(img.path, rawUrl);
    registerLocalPreview(`/${img.path}`, rawUrl);
  }
}

export async function refreshRepoTree(
  repo: GitHubRepoSummary,
  branchName: string,
  token: string
) {
  setState({ loadingTree: true, error: null });
  try {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const [treeRes, branchRes] = await Promise.all([
      fetch(
        `https://api.github.com/repos/${repo.full_name}/git/trees/${encodeURIComponent(branchName)}?recursive=1`,
        { headers }
      ),
      fetch(`https://api.github.com/repos/${repo.full_name}/branches?per_page=50`, {
        headers,
      }),
    ]);

    let branches = state.branches;
    if (branchRes.ok) {
      const bJson = (await branchRes.json()) as { name: string }[];
      branches = bJson.map((b) => b.name);
    }

    if (!treeRes.ok) {
      setState({
        loadingTree: false,
        branches,
        repoImages: [],
        error: `Could not read files from ${repo.full_name} (${treeRes.status}).`,
      });
      return;
    }

    const treeJson = (await treeRes.json()) as {
      tree?: { path: string; type: string; sha: string; size?: number }[];
    };

    const images: GitHubRepoImage[] = (treeJson.tree || [])
      .filter((entry) => entry.type === 'blob' && IMAGE_EXT_REGEX.test(entry.path))
      .map((entry) => {
        const lastSlash = entry.path.lastIndexOf('/');
        return {
          path: entry.path,
          sha: entry.sha,
          size: entry.size || 0,
          folder: lastSlash === -1 ? 'root' : entry.path.slice(0, lastSlash),
          name: lastSlash === -1 ? entry.path : entry.path.slice(lastSlash + 1),
        };
      });

    if (!repo.private) {
      registerPublicRepoImageUrls(repo, branchName, images);
    }

    setState({
      loadingTree: false,
      branches,
      repoImages: images,
      error: null,
    });
  } catch {
    setState({
      loadingTree: false,
      error: 'Network error while reading repository files.',
    });
  }
}

export async function selectGitHubRepo(
  repo: GitHubRepoSummary | null,
  branchOverride?: string
) {
  if (!repo) {
    try {
      localStorage.removeItem(SELECTED_REPO_KEY);
    } catch {
      // ignore
    }
    setState({
      selectedRepo: null,
      selectedBranch: 'main',
      branches: [],
      repoImages: [],
      error: null,
    });
    return;
  }

  const branch = branchOverride || repo.default_branch || 'main';
  try {
    localStorage.setItem(SELECTED_REPO_KEY, repo.full_name);
  } catch {
    // ignore
  }
  setState({
    selectedRepo: repo,
    selectedBranch: branch,
    branches: [branch],
    repoImages: [],
  });
  if (state.token) {
    await refreshRepoTree(repo, branch, state.token);
  }
}

export async function fetchGitHubRepos(token: string) {
  setState({ loadingRepos: true, error: null });
  try {
    const res = await fetch(
      'https://api.github.com/user/repos?sort=updated&per_page=100&affiliation=owner,collaborator,organization_member',
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
        },
      }
    );
    if (!res.ok) {
      setState({
        loadingRepos: false,
        error: 'Could not load repositories from GitHub.',
      });
      return;
    }
    const repos = (await res.json()) as GitHubRepoSummary[];
    setState({ repos, loadingRepos: false });

    let savedRepoName = '';
    try {
      savedRepoName = localStorage.getItem(SELECTED_REPO_KEY) || '';
    } catch {
      // ignore
    }
    if (savedRepoName) {
      const match = repos.find((r) => r.full_name === savedRepoName);
      if (match) {
        await selectGitHubRepo(match);
      }
    }
  } catch {
    setState({
      loadingRepos: false,
      error: 'Network error while fetching GitHub repositories.',
    });
  }
}

export async function initGitHubSession() {
  if (sessionInitialized) return;
  sessionInitialized = true;

  let authParam: string | null = null;
  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href);
    authParam = url.searchParams.get('github_auth');
    if (authParam) {
      url.searchParams.delete('github_auth');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  }

  let notice: string | null = null;
  if (authParam === 'not_configured') {
    notice =
      'GitHub OAuth is not configured on Vercel yet. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in Vercel Environment Variables.';
  } else if (authParam === 'denied') {
    notice = 'GitHub authorization was cancelled.';
  } else if (authParam && authParam !== 'connected') {
    notice = 'GitHub login failed. Please check your OAuth App Callback URL and secrets.';
  }

  try {
    const res = await fetch('/api/github/session', { credentials: 'same-origin' });
    if (!res.ok) {
      setState({ loadingSession: false, authNotice: notice });
      return;
    }
    const data = (await res.json()) as {
      configured?: boolean;
      connected?: boolean;
      token?: string;
      user?: GitHubUser;
    };

    if (!data.configured) {
      setState({
        configured: false,
        loadingSession: false,
        connectedUser: null,
        token: null,
        authNotice: notice,
      });
      return;
    }

    if (data.connected && data.token && data.user) {
      setState({
        configured: true,
        loadingSession: false,
        connectedUser: data.user,
        token: data.token,
        authNotice: authParam === 'connected' ? `Connected as @${data.user.login}` : notice,
      });
      await fetchGitHubRepos(data.token);
      return;
    }

    setState({
      configured: true,
      loadingSession: false,
      connectedUser: null,
      token: null,
      authNotice: notice,
    });
  } catch {
    setState({ loadingSession: false, authNotice: notice });
  }
}

export async function disconnectGitHub() {
  try {
    await fetch('/api/github/logout', { method: 'POST', credentials: 'same-origin' });
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(SELECTED_REPO_KEY);
  } catch {
    // ignore
  }
  setState({
    connectedUser: null,
    token: null,
    repos: [],
    selectedRepo: null,
    branches: [],
    repoImages: [],
    error: null,
    authNotice: null,
  });
}

export function clearGitHubNotice() {
  setState({ authNotice: null, error: null });
}

/**
 * Resolves a repo-relative image path (e.g. "./assets/demo.png") or private raw URL
 * against the currently connected GitHub repo, caching blob/raw URLs into localPreviewStore
 * so both Write mode and Preview mode render images cleanly.
 */
export async function resolveRepoImagePreview(rawSrc: string): Promise<string | null> {
  const trimmed = rawSrc.trim();
  if (!trimmed) return null;

  const existing = getLocalPreview(trimmed);
  if (existing) return existing;

  const { selectedRepo, selectedBranch, repoImages, token } = state;
  if (!selectedRepo) return null;

  let cleanPath = '';
  const rawMatch = trimmed.match(
    /^https?:\/\/raw\.githubusercontent\.com\/([^/]+\/[^/]+)\/[^/]+\/(.+)$/i
  );
  if (rawMatch) {
    if (rawMatch[1].toLowerCase() !== selectedRepo.full_name.toLowerCase()) {
      return null;
    }
    cleanPath = normalizeRepoRelPath(rawMatch[2]);
  } else if (!/^https?:\/\//i.test(trimmed)) {
    cleanPath = normalizeRepoRelPath(trimmed);
  } else {
    return null;
  }

  if (!cleanPath) return null;

  const matchImg = repoImages.find(
    (img) => img.path.toLowerCase() === cleanPath.toLowerCase()
  );
  const resolvedPath = matchImg?.path || cleanPath;

  if (!selectedRepo.private) {
    if (!matchImg) return null;
    const rawUrl = `https://raw.githubusercontent.com/${selectedRepo.full_name}/${encodeURIComponent(selectedBranch)}/${encodeURI(resolvedPath)}`;
    registerLocalPreview(`./${resolvedPath}`, rawUrl);
    registerLocalPreview(resolvedPath, rawUrl);
    registerLocalPreview(`/${resolvedPath}`, rawUrl);
    registerLocalPreview(trimmed, rawUrl);
    return rawUrl;
  }

  if (!token) return null;

  const cacheKey = `${selectedRepo.full_name}@${selectedBranch}:${resolvedPath}`;
  const inflight = inflightBlobFetches.get(cacheKey);
  if (inflight) return inflight;

  const task = (async (): Promise<string | null> => {
    try {
      let res: Response;
      if (matchImg?.sha) {
        res = await fetch(
          `https://api.github.com/repos/${selectedRepo.full_name}/git/blobs/${matchImg.sha}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: 'application/vnd.github.raw',
            },
          }
        );
      } else {
        res = await fetch(
          `https://api.github.com/repos/${selectedRepo.full_name}/contents/${encodeURI(resolvedPath)}?ref=${encodeURIComponent(selectedBranch)}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: 'application/vnd.github.raw',
            },
          }
        );
      }

      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      const blob = new Blob([buf], { type: getMimeType(resolvedPath) });
      const blobUrl = URL.createObjectURL(blob);

      registerLocalPreview(`./${resolvedPath}`, blobUrl);
      registerLocalPreview(resolvedPath, blobUrl);
      registerLocalPreview(`/${resolvedPath}`, blobUrl);
      registerLocalPreview(trimmed, blobUrl);
      return blobUrl;
    } catch {
      return null;
    } finally {
      inflightBlobFetches.delete(cacheKey);
    }
  })();

  inflightBlobFetches.set(cacheKey, task);
  return task;
}
