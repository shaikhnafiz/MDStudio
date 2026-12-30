import { useEffect, useState } from 'react';
import {
  getLocalPreview,
  getPendingUploadFilesForMarkdown,
  markPendingFileUploaded,
  registerLocalPreview,
} from './localPreviewStore';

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

export interface GitHubRepoReadme {
  path: string;
  sha: string | null;
  content: string;
  repoFullName: string;
  branch: string;
  htmlUrl?: string;
}

export interface GitHubRepoState {
  configured: boolean;
  loadingSession: boolean;
  loadingRepos: boolean;
  loadingTree: boolean;
  loadingReadme: boolean;
  uploadingImage: boolean;
  pushingReadme: boolean;
  connectedUser: GitHubUser | null;
  token: string | null;
  repos: GitHubRepoSummary[];
  selectedRepo: GitHubRepoSummary | null;
  selectedBranch: string;
  branches: string[];
  repoImages: GitHubRepoImage[];
  repoFolders: string[];
  repoReadme: GitHubRepoReadme | null;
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
  loadingReadme: false,
  uploadingImage: false,
  pushingReadme: false,
  connectedUser: null,
  token: null,
  repos: [],
  selectedRepo: null,
  selectedBranch: 'main',
  branches: [],
  repoImages: [],
  repoFolders: ['assets', 'images'],
  repoReadme: null,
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

function decodeGitHubBase64Utf8(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(bin);
}

function encodeArrayBufferBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(bin);
}

function extractFoldersFromTree(treeEntries: { path: string; type: string }[]): string[] {
  const folderSet = new Set<string>(['assets', 'images']);
  for (const entry of treeEntries) {
    if (entry.type === 'tree') {
      if (!entry.path.startsWith('.') && !entry.path.startsWith('node_modules')) {
        folderSet.add(entry.path);
      }
    } else if (entry.type === 'blob' && IMAGE_EXT_REGEX.test(entry.path)) {
      const idx = entry.path.lastIndexOf('/');
      if (idx > 0) folderSet.add(entry.path.slice(0, idx));
    }
  }
  return Array.from(folderSet).sort((a, b) => a.localeCompare(b));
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

export async function fetchRepoReadme(
  repo: GitHubRepoSummary,
  branchName: string,
  token: string
): Promise<GitHubRepoReadme | null> {
  setState({ loadingReadme: true });
  try {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(
      `https://api.github.com/repos/${repo.full_name}/readme?ref=${encodeURIComponent(branchName)}`,
      { headers }
    );

    if (res.status === 404) {
      const emptyReadme: GitHubRepoReadme = {
        path: 'README.md',
        sha: null,
        content: '',
        repoFullName: repo.full_name,
        branch: branchName,
      };
      setState({ loadingReadme: false, repoReadme: emptyReadme });
      return emptyReadme;
    }

    if (!res.ok) {
      setState({ loadingReadme: false });
      return null;
    }

    const json = (await res.json()) as {
      path?: string;
      sha?: string;
      content?: string;
      html_url?: string;
    };

    const content = json.content ? decodeGitHubBase64Utf8(json.content) : '';
    const loaded: GitHubRepoReadme = {
      path: json.path || 'README.md',
      sha: json.sha || null,
      content,
      repoFullName: repo.full_name,
      branch: branchName,
      htmlUrl: json.html_url,
    };
    setState({ loadingReadme: false, repoReadme: loaded });
    return loaded;
  } catch {
    setState({ loadingReadme: false });
    return null;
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

    const entries = treeJson.tree || [];
    const images: GitHubRepoImage[] = entries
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
      repoFolders: extractFoldersFromTree(entries),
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
      repoFolders: ['assets', 'images'],
      repoReadme: null,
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
    repoReadme: null,
  });

  if (state.token) {
    await Promise.all([
      refreshRepoTree(repo, branch, state.token),
      fetchRepoReadme(repo, branch, state.token),
    ]);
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
    repoFolders: ['assets', 'images'],
    repoReadme: null,
    error: null,
    authNotice: null,
  });
}

export function clearGitHubNotice() {
  setState({ authNotice: null, error: null });
}

async function putRepoFileContent(
  file: File,
  targetPath: string,
  commitMessage?: string
): Promise<{
  ok: boolean;
  finalPath?: string;
  sha?: string;
  error?: string;
}> {
  const { selectedRepo, selectedBranch, token, repoImages, repoFolders } = state;
  if (!selectedRepo || !token) {
    return { ok: false, error: 'Connect and select a GitHub repository first.' };
  }

  const cleanTarget = targetPath.trim().replace(/^\/+/, '');
  const buf = await file.arrayBuffer();
  const contentB64 = encodeArrayBufferBase64(buf);

  let existingSha: string | undefined = repoImages.find(
    (img) => img.path.toLowerCase() === cleanTarget.toLowerCase()
  )?.sha;

  if (!existingSha) {
    const checkRes = await fetch(
      `https://api.github.com/repos/${selectedRepo.full_name}/contents/${encodeURI(cleanTarget)}?ref=${encodeURIComponent(selectedBranch)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
        },
      }
    );
    if (checkRes.ok) {
      const checkJson = (await checkRes.json()) as { sha?: string };
      existingSha = checkJson.sha;
    }
  }

  const putRes = await fetch(
    `https://api.github.com/repos/${selectedRepo.full_name}/contents/${encodeURI(cleanTarget)}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: commitMessage?.trim() || `Add ${cleanTarget} via MDStudio`,
        content: contentB64,
        branch: selectedBranch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    }
  );

  if (!putRes.ok) {
    const errBody = (await putRes.json().catch(() => ({}))) as { message?: string };
    return { ok: false, error: errBody.message || `Upload failed (${putRes.status})` };
  }

  const putJson = (await putRes.json()) as {
    content?: { sha?: string; path?: string; size?: number };
  };
  const finalPath = putJson.content?.path || cleanTarget;
  const newSha = putJson.content?.sha || existingSha || '';

  const blobUrl = URL.createObjectURL(file);
  registerLocalPreview(`./${finalPath}`, blobUrl);
  registerLocalPreview(finalPath, blobUrl);
  registerLocalPreview(`/${finalPath}`, blobUrl);

  const lastSlash = finalPath.lastIndexOf('/');
  const folderName = lastSlash === -1 ? 'root' : finalPath.slice(0, lastSlash);
  const newEntry: GitHubRepoImage = {
    path: finalPath,
    sha: newSha,
    size: putJson.content?.size || file.size,
    folder: folderName,
    name: lastSlash === -1 ? finalPath : finalPath.slice(lastSlash + 1),
  };

  const nextImages = [
    newEntry,
    ...state.repoImages.filter((i) => i.path.toLowerCase() !== finalPath.toLowerCase()),
  ];
  const nextFolders =
    folderName !== 'root' && !repoFolders.includes(folderName)
      ? [...repoFolders, folderName].sort((a, b) => a.localeCompare(b))
      : repoFolders;

  setState({
    repoImages: nextImages,
    repoFolders: nextFolders,
  });

  return { ok: true, finalPath, sha: newSha };
}

export async function uploadImageToRepo(
  file: File,
  folder: string,
  commitMessage?: string
): Promise<{
  ok: boolean;
  relPath?: string;
  error?: string;
}> {
  const { selectedRepo, token } = state;
  if (!selectedRepo || !token) {
    return { ok: false, error: 'Connect and select a GitHub repository first.' };
  }

  const cleanFolder = folder.trim().replace(/^\/+|\/+$/g, '').replace(/^root$/i, '');
  const safeName = file.name.trim().replace(/[/\\]/g, '-');
  const targetPath = cleanFolder ? `${cleanFolder}/${safeName}` : safeName;

  setState({ uploadingImage: true, error: null });
  try {
    const res = await putRepoFileContent(file, targetPath, commitMessage);
    if (!res.ok || !res.finalPath) {
      setState({ uploadingImage: false, error: res.error || 'Upload failed' });
      return { ok: false, error: res.error || 'Upload failed' };
    }
    setState({ uploadingImage: false, error: null });
    return { ok: true, relPath: `./${res.finalPath}` };
  } catch {
    setState({
      uploadingImage: false,
      error: 'Network error while uploading image to GitHub.',
    });
    return { ok: false, error: 'Network error while uploading image to GitHub.' };
  }
}

export async function pushReadmeToRepo(
  markdownContent: string,
  commitMessage: string
): Promise<{
  ok: boolean;
  commitUrl?: string;
  fileUrl?: string;
  uploadedImages?: number;
  error?: string;
}> {
  const { selectedRepo, selectedBranch, token, repoReadme } = state;
  if (!selectedRepo || !token) {
    return { ok: false, error: 'Connect and select a GitHub repository first.' };
  }

  const targetPath = repoReadme?.path || 'README.md';
  const slashIdx = targetPath.lastIndexOf('/');
  const readmeDir = slashIdx > 0 ? targetPath.slice(0, slashIdx) : '';
  setState({ pushingReadme: true, error: null });

  try {
    // 1. Upload any dropped local images referenced in README BEFORE pushing README.md
    const pendingUploads = getPendingUploadFilesForMarkdown(markdownContent);
    let uploadedImages = 0;

    for (const { relPath, file } of pendingUploads) {
      const cleanRel = relPath.replace(/^\.?\//, '');
      const repoAssetPath = readmeDir ? `${readmeDir}/${cleanRel}` : cleanRel;
      const uploadRes = await putRepoFileContent(
        file,
        repoAssetPath,
        `Add ${repoAssetPath} via MDStudio`
      );
      if (!uploadRes.ok) {
        const errMsg = `Failed to upload "${repoAssetPath}": ${uploadRes.error || 'Unknown error'}. README was not pushed so no broken image links were created.`;
        setState({ pushingReadme: false, error: errMsg });
        return { ok: false, error: errMsg };
      }
      markPendingFileUploaded(relPath);
      uploadedImages++;
    }

    // 2. Always fetch latest README SHA so back-to-back pushes never conflict
    let latestSha = repoReadme?.sha || undefined;
    const headRes = await fetch(
      `https://api.github.com/repos/${selectedRepo.full_name}/contents/${encodeURI(targetPath)}?ref=${encodeURIComponent(selectedBranch)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
        },
      }
    );
    if (headRes.ok) {
      const headJson = (await headRes.json()) as { sha?: string };
      if (headJson.sha) latestSha = headJson.sha;
    } else if (headRes.status === 404) {
      latestSha = undefined;
    }

    const putRes = await fetch(
      `https://api.github.com/repos/${selectedRepo.full_name}/contents/${encodeURI(targetPath)}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message:
            commitMessage.trim() ||
            (latestSha ? `Update ${targetPath} via MDStudio` : `Create ${targetPath} via MDStudio`),
          content: encodeUtf8Base64(markdownContent),
          branch: selectedBranch,
          ...(latestSha ? { sha: latestSha } : {}),
        }),
      }
    );

    if (!putRes.ok) {
      const errBody = (await putRes.json().catch(() => ({}))) as { message?: string };
      const msg = errBody.message || `Push failed (${putRes.status})`;
      setState({ pushingReadme: false, error: msg });
      return { ok: false, error: msg };
    }

    const putJson = (await putRes.json()) as {
      content?: { sha?: string; html_url?: string };
      commit?: { html_url?: string };
    };

    setState({
      pushingReadme: false,
      repoReadme: {
        path: targetPath,
        sha: putJson.content?.sha || latestSha || null,
        content: markdownContent,
        repoFullName: selectedRepo.full_name,
        branch: selectedBranch,
        htmlUrl: putJson.content?.html_url,
      },
      error: null,
    });

    return {
      ok: true,
      commitUrl: putJson.commit?.html_url,
      fileUrl: putJson.content?.html_url,
      uploadedImages,
    };
  } catch {
    setState({
      pushingReadme: false,
      error: 'Network error while pushing README to GitHub.',
    });
    return { ok: false, error: 'Network error while pushing README to GitHub.' };
  }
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
