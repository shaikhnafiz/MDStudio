import { Alignment, CodeFormat, ShieldItem, ShieldStyle } from '../types/studio';
import { buildLucideDataUri, getCachedLucideSvg } from './lucideIcons';

export function normalizeHex(color?: string): string {
  if (!color) return '';
  return color.trim().replace(/^#/, '');
}

export function encodeShieldSegment(text: string): string {
  return encodeURIComponent(
    text
      .replace(/-/g, '--')
      .replace(/_/g, '__')
      .replace(/ /g, '_')
  );
}

export function parseGitHubRepo(input: string): string {
  const trimmed = input.trim().replace(/\.git$/, '').replace(/\/+$/, '');
  if (!trimmed) return 'vercel/next.js';

  const match = trimmed.match(/github\.com\/([^/\s]+\/[^/\s]+)/i);
  if (match && match[1]) {
    return match[1];
  }

  const parts = trimmed.split('/').filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]}/${parts[1]}`;
  }
  return trimmed;
}

export function parseGitHubUsername(input: string): string {
  const trimmed = input.trim().replace(/\/+$/, '');
  if (!trimmed) return 'octocat';
  const match = trimmed.match(/github\.com\/([^/\s]+)/i);
  if (match && match[1]) return match[1];
  return trimmed.split('/')[0] || 'octocat';
}

function applyLogoParams(
  params: URLSearchParams,
  logo?: string,
  logoColor?: string
) {
  const trimmed = logo?.trim();
  if (!trimmed) return;

  if (trimmed.startsWith('lucide:')) {
    const slug = trimmed.slice('lucide:'.length).trim().toLowerCase();
    const rawSvg = getCachedLucideSvg(slug);
    if (rawSvg) {
      params.set('logo', buildLucideDataUri(rawSvg, logoColor || 'ffffff'));
    }
    return;
  }

  params.set('logo', trimmed);
  if (logoColor?.trim()) params.set('logoColor', normalizeHex(logoColor));
}

export function buildShieldImageUrl(item: ShieldItem): string {
  if (item.kind === 'break') return '';
  if (item.directImageUrl) {
    return item.directImageUrl;
  }

  const params = new URLSearchParams();
  params.set('style', item.style);

  const cleanColor = normalizeHex(item.color);
  const cleanLabelColor = normalizeHex(item.labelColor);

  if (item.kind === 'static') {
    const labelPart = item.label ? encodeShieldSegment(item.label) : '';
    const msgPart = encodeShieldSegment(item.message || 'badge');
    const colorPart = cleanColor || '4f46e5';

    const path = labelPart
      ? `${labelPart}-${msgPart}-${colorPart}`
      : `-${msgPart}-${colorPart}`;

    if (cleanLabelColor) params.set('labelColor', cleanLabelColor);
    applyLogoParams(params, item.logo, item.logoColor);

    return `https://img.shields.io/badge/${path}?${params.toString()}`;
  }

  const endpoint = (item.dynamicEndpoint || 'github/stars').replace(/^\/+|\/+$/g, '');
  const target = (item.dynamicTarget || 'vercel/next.js').replace(/^\/+|\/+$/g, '');
  const extra = item.dynamicExtra ? `/${item.dynamicExtra.replace(/^\/+|\/+$/g, '')}` : '';

  if (cleanColor) params.set('color', cleanColor);
  if (cleanLabelColor) params.set('labelColor', cleanLabelColor);
  if (item.customLabel?.trim()) params.set('label', item.customLabel.trim());
  applyLogoParams(params, item.logo, item.logoColor);

  return `https://img.shields.io/${endpoint}/${target}${extra}?${params.toString()}`;
}

export function renderSingleBadge(item: ShieldItem, format: CodeFormat): string {
  const url = buildShieldImageUrl(item);
  const alt = (item.alt || item.title || item.message || item.label || 'Badge').replace(/"/g, '&quot;');
  const link = item.linkUrl?.trim();

  if (format === 'markdown') {
    const imgMd = `![${alt}](${url})`;
    return link ? `[${imgMd}](${link})` : imgMd;
  }

  const imgHtml = `<img src="${url}" alt="${alt}" />`;
  return link ? `<a href="${link}" target="_blank" rel="noreferrer">${imgHtml}</a>` : imgHtml;
}

export function splitIntoRows(items: ShieldItem[]): ShieldItem[][] {
  const rows: ShieldItem[][] = [[]];
  for (const item of items) {
    if (item.kind === 'break') {
      rows.push([]);
    } else {
      rows[rows.length - 1].push(item);
    }
  }
  return rows.filter((row) => row.length > 0);
}

export function generateTrayCode(
  items: ShieldItem[],
  align: Alignment,
  format: CodeFormat
): string {
  const rows = splitIntoRows(items);
  if (rows.length === 0) return '';

  // Vertical list / stacked layout
  if (align === 'stack') {
    const allBadges = rows.flat();
    if (format === 'markdown') {
      return allBadges.map((item) => `- ${renderSingleBadge(item, 'markdown')}`).join('\n');
    }
    return `<p align="left">\n${allBadges
      .map((item) => `  ${renderSingleBadge(item, 'html')}`)
      .join('<br />\n')}\n</p>`;
  }

  if (format === 'markdown' && align === 'left') {
    return rows
      .map((row) => row.map((item) => renderSingleBadge(item, 'markdown')).join(' '))
      .join('  \n');
  }

  if (format === 'markdown') {
    const innerRows = rows.map((row) =>
      row.map((item) => `  ${renderSingleBadge(item, 'html')}`).join('\n')
    );
    return `<p align="${align}">\n${innerRows.join('\n  <br />\n')}\n</p>`;
  }

  if (align === 'left') {
    const innerRows = rows.map((row) =>
      row.map((item) => `  ${renderSingleBadge(item, 'html')}`).join('\n')
    );
    return `<p>\n${innerRows.join('\n  <br />\n')}\n</p>`;
  }

  const innerRows = rows.map((row) =>
    row.map((item) => `  ${renderSingleBadge(item, 'html')}`).join('\n')
  );
  return `<p align="${align}">\n${innerRows.join('\n  <br />\n')}\n</p>`;
}

export function createUid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function applyStyleToAll(items: ShieldItem[], style: ShieldStyle): ShieldItem[] {
  return items.map((item) => {
    if (item.kind === 'break') return item;
    if (item.directImageUrl) return item;
    return { ...item, style };
  });
}
