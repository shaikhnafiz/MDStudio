export interface LucideIconEntry {
  slug: string;
  tags: string[];
}

export const FALLBACK_LUCIDE_ICONS: LucideIconEntry[] = [
  { slug: 'rocket', tags: ['launch', 'deploy', 'fast'] },
  { slug: 'shield', tags: ['security', 'badge', 'protect'] },
  { slug: 'shield-check', tags: ['verified', 'safe', 'security'] },
  { slug: 'zap', tags: ['fast', 'lightning', 'power'] },
  { slug: 'star', tags: ['favorite', 'rating', 'github'] },
  { slug: 'download', tags: ['save', 'install', 'release'] },
  { slug: 'terminal', tags: ['cli', 'console', 'code'] },
  { slug: 'code-2', tags: ['developer', 'programming'] },
  { slug: 'cpu', tags: ['hardware', 'ai', 'compute'] },
  { slug: 'database', tags: ['sql', 'storage', 'data'] },
  { slug: 'globe', tags: ['web', 'internet', 'world'] },
  { slug: 'lock', tags: ['auth', 'private', 'secure'] },
  { slug: 'check-circle-2', tags: ['done', 'passing', 'ok'] },
  { slug: 'flame', tags: ['hot', 'trending', 'popular'] },
  { slug: 'layers', tags: ['stack', 'ui', 'design'] },
  { slug: 'package', tags: ['npm', 'bundle', 'box'] },
  { slug: 'git-branch', tags: ['git', 'version', 'repo'] },
  { slug: 'book-open', tags: ['docs', 'readme', 'guide'] },
  { slug: 'bug', tags: ['issue', 'debug', 'fix'] },
  { slug: 'wrench', tags: ['tools', 'config', 'build'] },
];

const SVG_STORAGE_KEY = 'mdstudio_lucide_svg_v1';
const svgCache = new Map<string, string>();

try {
  const saved = localStorage.getItem(SVG_STORAGE_KEY);
  if (saved) {
    const parsed = JSON.parse(saved) as Record<string, string>;
    for (const [k, v] of Object.entries(parsed)) {
      svgCache.set(k, v);
    }
  }
} catch {
  // ignore storage errors
}

function persistSvgCache() {
  try {
    const obj: Record<string, string> = {};
    for (const [k, v] of svgCache.entries()) {
      obj[k] = v;
    }
    localStorage.setItem(SVG_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // ignore
  }
}

let cachedCatalog: LucideIconEntry[] | null = null;
let catalogPromise: Promise<LucideIconEntry[]> | null = null;

export async function loadAllLucideIcons(): Promise<LucideIconEntry[]> {
  if (cachedCatalog) return cachedCatalog;
  if (catalogPromise) return catalogPromise;

  catalogPromise = fetch(
    'https://cdn.jsdelivr.net/npm/lucide-static@latest/tags.json'
  )
    .then((res) => (res.ok ? res.json() : null))
    .then((raw: Record<string, string[]> | null) => {
      if (!raw || typeof raw !== 'object') return FALLBACK_LUCIDE_ICONS;
      const entries: LucideIconEntry[] = Object.entries(raw).map(([slug, tags]) => ({
        slug,
        tags: Array.isArray(tags) ? tags : [],
      }));
      cachedCatalog = entries;
      return entries;
    })
    .catch(() => FALLBACK_LUCIDE_ICONS);

  return catalogPromise;
}

export function getCachedLucideSvg(slug: string): string | undefined {
  return svgCache.get(slug);
}

export async function fetchLucideSvg(slug: string): Promise<string | null> {
  const clean = slug.trim().toLowerCase();
  if (!clean) return null;
  if (svgCache.has(clean)) return svgCache.get(clean)!;

  try {
    const res = await fetch(
      `https://cdn.jsdelivr.net/npm/lucide-static@latest/icons/${encodeURIComponent(clean)}.svg`
    );
    if (!res.ok) return null;
    const rawSvg = await res.text();
    const cleaned = rawSvg
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\s+class="[^"]*"/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    svgCache.set(clean, cleaned);
    persistSvgCache();
    return cleaned;
  } catch {
    return null;
  }
}

/**
 * Converts a Lucide SVG string into a colored `data:image/svg+xml;base64,...` URI
 * ready for Shields.io `?logo=` parameter.
 */
export function buildLucideDataUri(rawSvg: string, colorHex?: string): string {
  const cleanColor = (colorHex || 'ffffff').trim().replace(/^#/, '');
  const strokeColor =
    cleanColor.toLowerCase() === 'white'
      ? '#ffffff'
      : cleanColor.toLowerCase() === 'black'
        ? '#000000'
        : /^[0-9a-fA-F]{3,8}$/.test(cleanColor)
          ? `#${cleanColor}`
          : cleanColor || '#ffffff';

  const coloredSvg = rawSvg.replace(
    /stroke="currentColor"/g,
    `stroke="${strokeColor}"`
  );
  const b64 = btoa(unescape(encodeURIComponent(coloredSvg)));
  return `data:image/svg+xml;base64,${b64}`;
}
