/**
 * Transient in-memory registry mapping local repo relative paths (e.g. "./assets/screen.png")
 * to browser Object URLs ("blob:...") so local dropped files render inside Preview mode too.
 */
const localPreviewMap = new Map<string, string>();

export function registerLocalPreview(pathKey: string, blobUrl: string) {
  localPreviewMap.set(pathKey.trim(), blobUrl);
}

export function getLocalPreview(pathKey: string): string | undefined {
  return localPreviewMap.get(pathKey.trim());
}

export function replaceLocalPreviewsInHtml(html: string): string {
  if (localPreviewMap.size === 0) return html;
  let updated = html;
  for (const [pathKey, blobUrl] of localPreviewMap.entries()) {
    for (const candidate of [pathKey, encodeURI(pathKey)]) {
      const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      updated = updated.replace(new RegExp(`src="${escaped}"`, 'g'), `src="${blobUrl}"`);
    }
  }
  return updated;
}
