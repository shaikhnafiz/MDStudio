/**
 * In-memory registry mapping repo relative paths (e.g. "./assets/screen.png")
 * to live preview URLs ("blob:..." or "https://raw.githubusercontent.com/...")
 * and pending local File objects so dropped images render immediately AND
 * automatically upload to the connected GitHub repo when pushing README.md.
 */
const localPreviewMap = new Map<string, string>();
const pendingFileMap = new Map<string, File>();
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

export function subscribeLocalPreviews(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function sanitizeAssetFileName(rawName: string): string {
  const cleaned = rawName
    .trim()
    .replace(/[/\\]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/["'`<>()?#%]+/g, '')
    .replace(/^\.+/, '');
  return cleaned || 'image.png';
}

export function registerLocalPreview(pathKey: string, previewUrl: string) {
  const key = pathKey.trim();
  if (!key) return;
  if (localPreviewMap.get(key) === previewUrl) return;
  localPreviewMap.set(key, previewUrl);
  notifyListeners();
}

export function registerLocalAssetDrop(
  file: File,
  folder = 'assets'
): { relPath: string; previewUrl: string } {
  const cleanFolder = folder.trim().replace(/^\/+|\/+$/g, '') || 'assets';
  const safeName = sanitizeAssetFileName(file.name);
  const relPath = `./${cleanFolder}/${safeName}`;
  const previewUrl = URL.createObjectURL(file);

  pendingFileMap.set(relPath, file);
  localPreviewMap.set(relPath, previewUrl);
  localPreviewMap.set(relPath.slice(2), previewUrl);
  notifyListeners();

  return { relPath, previewUrl };
}

export function markPendingFileUploaded(relPath: string) {
  pendingFileMap.delete(relPath.trim());
}

function isPathReferencedInMarkdown(markdown: string, relPath: string): boolean {
  const trimmed = relPath.trim();
  if (!trimmed) return false;
  const stripped = trimmed.replace(/^\.?\//, '');
  const candidates = new Set<string>([
    trimmed,
    stripped,
    `/${stripped}`,
    encodeURI(trimmed),
    encodeURI(stripped),
  ]);
  for (const c of candidates) {
    if (c && markdown.includes(c)) return true;
  }
  return false;
}

export function getPendingUploadFilesForMarkdown(
  markdown: string
): { relPath: string; file: File }[] {
  const results: { relPath: string; file: File }[] = [];
  for (const [relPath, file] of pendingFileMap.entries()) {
    if (isPathReferencedInMarkdown(markdown, relPath)) {
      results.push({ relPath, file });
    }
  }
  return results;
}

function normalizeRelativeImageRef(raw: string, readmePath = 'README.md'): string {
  let clean = raw.trim().replace(/^<|>$/g, '');
  try {
    clean = decodeURI(clean);
  } catch {
    // ignore malformed URI
  }
  if (clean.startsWith('/')) {
    return clean.slice(1);
  }
  clean = clean.replace(/^\.\//, '');
  const slashIdx = readmePath.lastIndexOf('/');
  const readmeDir = slashIdx > 0 ? readmePath.slice(0, slashIdx) : '';
  if (!readmeDir) return clean;
  // Resolve simple ../ segments relative to readmeDir
  const baseParts = readmeDir.split('/').filter(Boolean);
  for (const seg of clean.split('/')) {
    if (seg === '.' || !seg) continue;
    if (seg === '..') {
      baseParts.pop();
    } else {
      baseParts.push(seg);
    }
  }
  return baseParts.join('/');
}

function extractImageRefsFromMarkdown(markdown: string): string[] {
  const refs = new Set<string>();
  const mdImgRegex = /!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let m: RegExpExecArray | null;
  while ((m = mdImgRegex.exec(markdown)) !== null) {
    if (m[1]) refs.add(m[1].trim());
  }
  const htmlImgRegex = /<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;
  while ((m = htmlImgRegex.exec(markdown)) !== null) {
    if (m[1]) refs.add(m[1].trim());
  }
  return Array.from(refs);
}

export function findMissingRelativeImages(
  markdown: string,
  existingRepoPaths: string[],
  readmePath = 'README.md'
): string[] {
  const existingSet = new Set(existingRepoPaths.map((p) => p.toLowerCase()));
  const missing: string[] = [];

  for (const ref of extractImageRefsFromMarkdown(markdown)) {
    if (
      !ref ||
      /^(https?:|data:|blob:|mailto:|#)/i.test(ref) ||
      /img\.shields\.io/i.test(ref)
    ) {
      continue;
    }

    // Check if covered by a pending dropped file
    let coveredByPending = false;
    for (const pendingRel of pendingFileMap.keys()) {
      const pNorm = pendingRel.replace(/^\.?\//, '').toLowerCase();
      const rNorm = ref.replace(/^\.?\//, '').toLowerCase();
      if (pNorm === rNorm || encodeURI(pNorm) === rNorm) {
        coveredByPending = true;
        break;
      }
    }
    if (coveredByPending) continue;

    const repoTarget = normalizeRelativeImageRef(ref, readmePath).toLowerCase();
    if (!existingSet.has(repoTarget)) {
      missing.push(ref);
    }
  }

  return missing;
}

export function getLocalPreview(pathKey: string): string | undefined {
  const trimmed = pathKey.trim();
  if (!trimmed) return undefined;
  const direct = localPreviewMap.get(trimmed);
  if (direct) return direct;

  const stripped = trimmed.replace(/^\.?\//, '');
  const candidates = [stripped, `./${stripped}`, `/${stripped}`];
  try {
    const decoded = decodeURI(stripped);
    if (decoded !== stripped) {
      candidates.push(decoded, `./${decoded}`, `/${decoded}`);
    }
  } catch {
    // ignore malformed URI
  }

  for (const c of candidates) {
    const hit = localPreviewMap.get(c);
    if (hit) return hit;
  }
  return undefined;
}

export function replaceLocalPreviewsInHtml(html: string): string {
  if (localPreviewMap.size === 0) return html;
  let updated = html;
  for (const [pathKey, previewUrl] of localPreviewMap.entries()) {
    const variants = new Set<string>([pathKey, encodeURI(pathKey)]);
    if (pathKey.startsWith('./')) {
      variants.add(pathKey.slice(2));
      variants.add(encodeURI(pathKey.slice(2)));
    } else if (!pathKey.startsWith('http') && !pathKey.startsWith('/')) {
      variants.add(`./${pathKey}`);
      variants.add(encodeURI(`./${pathKey}`));
    }
    for (const candidate of variants) {
      const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      updated = updated.replace(
        new RegExp(`src="${escaped}"`, 'g'),
        `src="${previewUrl}"`
      );
    }
  }
  return updated;
}
