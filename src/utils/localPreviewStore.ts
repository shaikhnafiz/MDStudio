/**
 * In-memory registry mapping repo relative paths (e.g. "./assets/screen.png")
 * to live preview URLs ("blob:..." or "https://raw.githubusercontent.com/...")
 * so local dropped files and connected GitHub repo images render in Write & Preview modes.
 */
const localPreviewMap = new Map<string, string>();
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

export function registerLocalPreview(pathKey: string, previewUrl: string) {
  const key = pathKey.trim();
  if (!key) return;
  if (localPreviewMap.get(key) === previewUrl) return;
  localPreviewMap.set(key, previewUrl);
  notifyListeners();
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
