import { JSONContent } from '@tiptap/react';
import { marked } from 'marked';
import {
  Alignment,
  CodeFormat,
  ImageGridLayout,
  ImageGridMode,
  ImageSlot,
  ShieldItem,
} from '../types/studio';
import { NavLinkItem } from './headingSlug';
import {
  IMAGE_PLACEHOLDER_FALLBACK_URL,
} from './readmeBlocks';
import { createUid, generateTrayCode, buildShieldImageUrl } from './shieldUrl';

/**
 * Extracts and normalizes a clean image/media URL from Markdown, HTML, GitHub blob links, or Google Drive links.
 */
export function extractCleanMediaUrl(input: string): string {
  let url = input.trim().replace(/^["'<]+|["'>]+$/g, '');

  // Linked Markdown image: [![alt](imgUrl)](linkUrl)
  const linkedMdMatch = url.match(/^\[!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)\]\([^)]+\)$/);
  if (linkedMdMatch?.[1]) {
    url = linkedMdMatch[1];
  } else {
    // Standard Markdown image: ![alt](imgUrl) or [text](url)
    const mdMatch = url.match(/^!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/);
    if (mdMatch?.[1]) {
      url = mdMatch[1];
    } else {
      // HTML <img src="...">
      const htmlMatch = url.match(/<img\s+[^>]*src=["']([^"']+)["']/i);
      if (htmlMatch?.[1]) {
        url = htmlMatch[1];
      }
    }
  }

  // Convert GitHub /blob/ page URL to raw.githubusercontent.com image URL
  const ghBlobMatch = url.match(
    /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^?#]+?)(?:\?raw=true)?$/i
  );
  if (ghBlobMatch) {
    return `https://raw.githubusercontent.com/${ghBlobMatch[1]}/${ghBlobMatch[2]}/${ghBlobMatch[3]}`;
  }

  // Convert Google Drive file share URL to direct embed URL
  const driveMatch = url.match(
    /^https?:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i
  );
  if (driveMatch?.[1]) {
    return `https://lh3.googleusercontent.com/d/${driveMatch[1]}`;
  }

  return url;
}

/**
 * Extracts a YouTube Video ID from standard watch, short youtu.be, or shorts URLs.
 */
export function extractYouTubeId(url: string): string | null {
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  return match?.[1] || null;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeMdCell(str: string): string {
  return str.replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

function chunk<T>(arr: T[], size: number): T[][] {
  const res: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    res.push(arr.slice(i, i + size));
  }
  return res;
}

function serializeInlineHtml(nodes?: JSONContent[]): string {
  if (!nodes) return '';
  return nodes
    .map((node) => {
      if (node.type === 'hardBreak') return '<br />';
      if (node.type !== 'text') return '';
      let text = escapeHtml(node.text || '');
      const marks = node.marks || [];
      for (const mark of marks) {
        if (mark.type === 'code') {
          text = `<code>${text}</code>`;
        } else if (mark.type === 'bold') {
          text = `<strong>${text}</strong>`;
        } else if (mark.type === 'italic') {
          text = `<em>${text}</em>`;
        } else if (mark.type === 'strike') {
          text = `<del>${text}</del>`;
        } else if (mark.type === 'link') {
          const href = escapeHtml(mark.attrs?.href || '#');
          text = `<a href="${href}">${text}</a>`;
        }
      }
      return text;
    })
    .join('');
}

function serializeInlineContent(nodes?: JSONContent[]): string {
  if (!nodes) return '';
  return nodes
    .map((node) => {
      if (node.type === 'hardBreak') return '  \n';
      if (node.type !== 'text') return '';
      let text = node.text || '';
      const marks = node.marks || [];
      for (const mark of marks) {
        if (mark.type === 'code') {
          text = `\`${text}\``;
        } else if (mark.type === 'bold') {
          text = `**${text}**`;
        } else if (mark.type === 'italic') {
          text = `*${text}*`;
        } else if (mark.type === 'strike') {
          text = `~~${text}~~`;
        } else if (mark.type === 'link') {
          const href = mark.attrs?.href || '#';
          text = `[${text}](${href})`;
        }
      }
      return text;
    })
    .join('');
}

function getPlaceholderForSlot(slotNum: number): string {
  const idx = Math.min(Math.max(slotNum, 1), 4);
  if (
    typeof window !== 'undefined' &&
    window.location.hostname &&
    !window.location.hostname.includes('localhost') &&
    !window.location.hostname.includes('127.0.0.1')
  ) {
    return `${window.location.origin}/placeholders/image-${idx}.svg`;
  }
  return `https://placehold.co/640x360/faf7f2/90620a.png?text=IMAGE+${idx}+%28Replace+src+in+README%29`;
}

function toSafeImgSrc(src: string): string {
  const trimmed = src.trim();
  if (!trimmed) return trimmed;
  return /\s/.test(trimmed) ? trimmed.replace(/\s+/g, '%20') : trimmed;
}

function serializeImageGridAttrs(attrs: Record<string, unknown>): string {
  const layout = (attrs.layout as ImageGridLayout) || '2-col';
  const mode = (attrs.mode as ImageGridMode) || 'html-table';
  const align = (attrs.align as 'left' | 'center' | 'right') || 'center';
  const width = (attrs.width as string) || '100%';
  const showCaptions = attrs.showCaptions !== false;
  const slots = (attrs.slots as ImageSlot[]) || [];

  const resolveSrc = (s: ImageSlot, slotNum: number) =>
    s.src?.trim() ? toSafeImgSrc(s.src) : getPlaceholderForSlot(slotNum);
  const resolveAlt = (s: ImageSlot, slotNum: number) =>
    s.caption?.trim() || s.alt?.trim() || `Image ${slotNum}`;

  if (mode === 'markdown-table') {
    if (layout === '1-col') {
      const slot = slots[0];
      if (!slot) return '';
      const cap =
        showCaptions && slot.caption?.trim()
          ? `\n\n<sub><b>${escapeHtml(slot.caption.trim())}</b></sub>`
          : '';
      const body = slot.src?.trim()
        ? `![${escapeMdCell(resolveAlt(slot, 1))}](${encodeURI(slot.src.trim())})`
        : 'DROP_IMAGE_1';
      return `<!-- 👇 Replace DROP_IMAGE_1 below by dropping your image in GitHub -->\n\n${body}${cap}`;
    }

    const cols = layout === '3-col' ? 3 : 2;
    const rows = chunk(slots, cols);
    const firstRow = rows[0] || [];
    const header = `| ${firstRow.map((_, idx) => `Image ${idx + 1}`).join(' | ')} |`;
    const divider = `| ${firstRow.map(() => ':---:').join(' | ')} |`;
    const body = rows.map((row, rIdx) => {
      const cells = row.map((slot, cIdx) => {
        const slotNum = rIdx * cols + cIdx + 1;
        const cap =
          showCaptions && slot.caption?.trim()
            ? `<br /><sub><b>${escapeMdCell(slot.caption.trim())}</b></sub>`
            : '';
        if (slot.src?.trim()) {
          return `![${escapeMdCell(resolveAlt(slot, slotNum))}](${encodeURI(slot.src.trim())})${cap}`;
        }
        return `DROP_IMAGE_${slotNum}${cap}`;
      });
      return `| ${cells.join(' | ')} |`;
    });
    return `${header}\n${divider}\n${body.join('\n')}`;
  }

  if (layout === '1-col') {
    const slot = slots[0];
    if (!slot) return '';
    const src = resolveSrc(slot, 1);
    const alt = resolveAlt(slot, 1);
    const imgHtml = `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" width="${escapeHtml(width)}" />`;
    const cap =
      showCaptions && slot.caption?.trim()
        ? `\n  <br /><sub><b>${escapeHtml(slot.caption.trim())}</b></sub>`
        : '';
    return `<p align="${align}">\n  <!-- 👇 IMAGE 1: Replace src="..." below with your image URL or ./assets/file.png -->\n  ${imgHtml}${cap}\n</p>`;
  }

  const cols = layout === '3-col' ? 3 : 2;
  const rows = chunk(slots, cols);

  const trs = rows
    .map((row, rIdx) => {
      const tds = row
        .map((slot, cIdx) => {
          const slotNum = rIdx * cols + cIdx + 1;
          const img = `<img src="${escapeHtml(resolveSrc(slot, slotNum))}" alt="${escapeHtml(resolveAlt(slot, slotNum))}" width="${escapeHtml(width)}" />`;
          const cap =
            showCaptions && slot.caption?.trim()
              ? `\n  <br /><sub><b>${escapeHtml(slot.caption.trim())}</b></sub>`
              : '';
          return `<td align="center" width="${Math.floor(100 / cols)}%">\n  <!-- 👇 IMAGE ${slotNum}: Replace src="..." below with your image URL or ./assets/file.png -->\n  ${img}${cap}\n</td>`;
        })
        .join('\n');
      return `<tr>\n${tds}\n</tr>`;
    })
    .join('\n');

  const tableHtml = `<table>\n${trs}\n</table>`;
  return align === 'center'
    ? `<div align="center">\n${tableHtml}\n</div>`
    : tableHtml;
}

function serializeVideoEmbedAttrs(attrs: Record<string, unknown>): string {
  const mode = (attrs.mode as 'autoplay' | 'youtube' | 'github-mp4') || 'youtube';
  const url = ((attrs.url as string) || '').trim();
  const coverUrl = ((attrs.coverUrl as string) || '').trim();
  const width = (attrs.width as string) || '100%';
  const align = (attrs.align as 'left' | 'center' | 'right') || 'center';
  const caption = ((attrs.caption as string) || '').trim();

  const showShield = Boolean(attrs.showShield);
  const shieldLabel = (attrs.shieldLabel as string) ?? 'Watch';
  const shieldMessage = (attrs.shieldMessage as string) ?? 'Demo Video';
  const shieldColor = (attrs.shieldColor as string) || 'd98a0f';
  const shieldLogo = (attrs.shieldLogo as string) ?? 'youtube';
  const shieldStyle = (attrs.shieldStyle as 'flat' | 'flat-square' | 'for-the-badge' | 'plastic' | 'social') || 'for-the-badge';

  const buildWatchShieldHtml = (targetHref: string) => {
    if (!showShield) return '';
    const shieldUrl = buildShieldImageUrl({
      id: 'vid-sh',
      kind: 'static',
      title: shieldLabel || 'Watch',
      label: shieldLabel,
      message: shieldMessage || 'Demo Video',
      color: shieldColor,
      labelColor: '1c1917',
      style: shieldStyle,
      logo: shieldLogo,
      logoColor: 'ffffff',
    });
    const imgTag = `<img src="${escapeHtml(shieldUrl)}" alt="${escapeHtml(`${shieldLabel} ${shieldMessage}`.trim())}" />`;
    return targetHref
      ? `\n  <br />\n  <a href="${escapeHtml(targetHref)}">${imgTag}</a>`
      : `\n  <br />\n  ${imgTag}`;
  };

  if (mode === 'github-mp4') {
    const targetUrl = url || 'https://github.com/user-attachments/assets/your-video-id';
    const capPart = caption ? `\n\n<sub><b>${escapeHtml(caption)}</b></sub>` : '';
    const shieldPart = showShield ? `\n\n<p align="${align}">${buildWatchShieldHtml(targetUrl).replace('\n  <br />', '')}\n</p>` : '';
    return `${targetUrl}${capPart}${shieldPart}`;
  }

  if (mode === 'youtube') {
    const ytId = extractYouTubeId(url);
    const thumb =
      coverUrl ||
      (ytId
        ? `https://img.youtube.com/vi/${ytId}/maxresdefault.jpg`
        : 'https://placehold.co/960x540/faf7f2/90620a.png?text=YouTube+Demo+Cover');
    const href = url || 'https://www.youtube.com/watch?v=VIDEO_ID';
    const cap = caption ? `\n  <br />\n  <sub><b>${escapeHtml(caption)}</b></sub>` : '';
    const shield = buildWatchShieldHtml(href);
    return `<p align="${align}">\n  <a href="${escapeHtml(href)}">\n    <img src="${escapeHtml(thumb)}" alt="${escapeHtml(caption || 'Watch Demo')}" width="${width}" />\n  </a>${shield}${cap}\n</p>`;
  }

  // autoplay GIF / WebP
  const gifSrc = url || './assets/demo.gif';
  const cap = caption ? `\n  <br />\n  <sub><b>${escapeHtml(caption)}</b></sub>` : '';
  const shield = buildWatchShieldHtml(url && /^https?:\/\//i.test(url) ? url : '');
  return `<p align="${align}">\n  <img src="${escapeHtml(gifSrc)}" alt="${escapeHtml(caption || 'Demo')}" width="${width}" />${shield}${cap}\n</p>`;
}

function serializeListNode(
  node: JSONContent,
  ordered: boolean,
  indent = ''
): string {
  const items = node.content || [];
  const childIndent = indent + (ordered ? '   ' : '  ');
  return items
    .map((li, idx) => {
      const prefix = ordered ? `${idx + 1}. ` : '- ';
      const children = li.content || [];
      const firstChild = children[0];
      const firstLineText =
        firstChild?.type === 'paragraph'
          ? serializeInlineContent(firstChild.content)
          : firstChild?.type === 'codeBlock'
            ? `\`${(firstChild.content || []).map((c) => c.text || '').join('')}\``
            : '';

      const lines: string[] = [`${indent}${prefix}${firstLineText}`];

      const restStart = firstChild && firstChild.type === 'paragraph' ? 1 : 0;
      for (let i = restStart; i < children.length; i++) {
        const child = children[i];
        if (child.type === 'bulletList') {
          lines.push(serializeListNode(child, false, childIndent));
        } else if (child.type === 'orderedList') {
          lines.push(serializeListNode(child, true, childIndent));
        } else if (child.type === 'paragraph') {
          const t = serializeInlineContent(child.content);
          if (t) lines.push(`${childIndent}${t}`);
        } else if (child.type === 'codeBlock') {
          const lang = (child.attrs?.language as string) || '';
          const code = (child.content || []).map((c) => c.text || '').join('');
          lines.push(`${childIndent}\`\`\`${lang}`);
          code.split('\n').forEach((l) => lines.push(`${childIndent}${l}`));
          lines.push(`${childIndent}\`\`\``);
        }
      }

      return lines.join('\n');
    })
    .join('\n');
}

function serializeTableNode(node: JSONContent): string {
  const rows = node.content || [];
  if (rows.length === 0) return '';

  const matrix = rows.map((row) =>
    (row.content || []).map((cell) => {
      const text = (cell.content || [])
        .map((p) => serializeInlineContent(p.content))
        .join(' ')
        .trim();
      return escapeMdCell(text);
    })
  );

  const header = `| ${matrix[0].join(' | ')} |`;
  const sep = `| ${matrix[0].map(() => '---').join(' | ')} |`;
  const body = matrix.slice(1).map((r) => `| ${r.join(' | ')} |`);
  return [header, sep, ...body].join('\n');
}

function serializeBlockNodes(children: JSONContent[]): string {
  const parts: string[] = [];

  for (const node of children) {
    switch (node.type) {
      case 'heading': {
        const level = Number(node.attrs?.level || 1);
        const align = (node.attrs?.textAlign as string) || 'left';
        if (align === 'center' || align === 'right') {
          const htmlText = serializeInlineHtml(node.content);
          if (!htmlText.trim()) break;
          parts.push(`<h${level} align="${align}">${htmlText}</h${level}>`);
        } else {
          const text = serializeInlineContent(node.content);
          if (!text.trim()) break;
          parts.push(`${'#'.repeat(level)} ${text}`);
        }
        break;
      }
      case 'paragraph': {
        const align = (node.attrs?.textAlign as string) || 'left';
        if (align === 'center' || align === 'right') {
          const htmlText = serializeInlineHtml(node.content);
          if (!htmlText.trim()) break;
          parts.push(`<p align="${align}">\n  ${htmlText}\n</p>`);
        } else {
          const text = serializeInlineContent(node.content);
          if (!text.trim()) break;
          parts.push(text);
        }
        break;
      }
      case 'horizontalRule':
        parts.push('---');
        break;
      case 'bulletList':
        parts.push(serializeListNode(node, false));
        break;
      case 'orderedList':
        parts.push(serializeListNode(node, true));
        break;
      case 'blockquote': {
        const inner = serializeBlockNodes(node.content || []);
        if (!inner.trim()) break;
        parts.push(
          inner
            .split('\n')
            .map((l) => (l.trim() ? `> ${l}` : '>'))
            .join('\n')
        );
        break;
      }
      case 'callout': {
        const kind = String(node.attrs?.kind || 'NOTE').toUpperCase();
        const inner = serializeBlockNodes(node.content || []);
        const bodyLines = inner.trim()
          ? inner.split('\n').map((l) => (l.trim() ? `> ${l}` : '>'))
          : ['>'];
        parts.push([`> [!${kind}]`, ...bodyLines].join('\n'));
        break;
      }
      case 'collapsible': {
        const title = String(node.attrs?.title || 'Click to expand').trim() || 'Click to expand';
        const openByDefault = Boolean(node.attrs?.openByDefault);
        const inner = serializeBlockNodes(node.content || []).trim();
        const openTag = openByDefault ? '<details open>' : '<details>';
        parts.push(
          `${openTag}\n<summary>${escapeHtml(title)}</summary>\n\n${inner || 'Content goes here.'}\n\n</details>`
        );
        break;
      }
      case 'codeBlock': {
        const lang = (node.attrs?.language as string) || '';
        const code = (node.content || []).map((c) => c.text || '').join('');
        parts.push(`\`\`\`${lang}\n${code}\n\`\`\``);
        break;
      }
      case 'table':
        parts.push(serializeTableNode(node));
        break;
      case 'imageGrid': {
        const md = serializeImageGridAttrs(node.attrs || {});
        if (md) parts.push(md);
        break;
      }
      case 'videoEmbed': {
        const md = serializeVideoEmbedAttrs(node.attrs || {});
        if (md) parts.push(md);
        break;
      }
      case 'shieldRow': {
        const items = (node.attrs?.items as ShieldItem[]) || [];
        const align = (node.attrs?.align as Alignment) || 'center';
        const format = (node.attrs?.format as CodeFormat) || 'markdown';
        const md = generateTrayCode(items, align, format);
        if (md) parts.push(md);
        break;
      }
      case 'sectionNavbar': {
        const items = ((node.attrs?.items as NavLinkItem[]) || []).filter(
          (it) => it.enabled && it.label.trim() && it.href.trim()
        );
        if (items.length === 0) break;
        const layout = (node.attrs?.layout as 'navbar' | 'toc') || 'navbar';
        const align = (node.attrs?.align as 'left' | 'center' | 'right') || 'center';
        const separator = (node.attrs?.separator as string) || '·';

        if (layout === 'toc') {
          const baseLevel = items.reduce((min, it) => {
            const lvl = it.level ?? 2;
            return lvl < min ? lvl : min;
          }, 6);
          parts.push(
            items
              .map((it) => {
                const depth = Math.max(0, (it.level ?? baseLevel) - baseLevel);
                const indent = '  '.repeat(depth);
                return `${indent}- [${it.label.trim()}](${it.href.trim()})`;
              })
              .join('\n')
          );
        } else if (align === 'center' || align === 'right') {
          const sepEntity =
            separator === '·'
              ? '&nbsp;&middot;&nbsp;'
              : separator === '•'
                ? '&nbsp;&bull;&nbsp;'
                : `&nbsp;${escapeHtml(separator)}&nbsp;`;
          const linksHtml = items
            .map(
              (it) =>
                `  <a href="${escapeHtml(it.href.trim())}">${escapeHtml(it.label.trim())}</a>`
            )
            .join(`\n  ${sepEntity}\n`);
          parts.push(`<p align="${align}">\n${linksHtml}\n</p>`);
        } else {
          parts.push(
            items
              .map((it) => `[${it.label.trim()}](${it.href.trim()})`)
              .join(` ${separator} `)
          );
        }
        break;
      }
    }
  }

  return parts.filter((p) => p.trim().length > 0).join('\n\n');
}

export function serializeTiptapToMarkdown(doc: JSONContent): string {
  return serializeBlockNodes(doc.content || []);
}

function encodeAttrJson(obj: unknown): string {
  return escapeHtml(JSON.stringify(obj));
}

const SHIELD_URL_REGEX =
  /^https?:\/\/(?:img\.shields\.io|komarev\.com|badgen\.net|forthebadge\.com|visitor-badge\.laobi\.icu|hits\.seeyoufarm\.com|hits\.sh|custom-icon-badges\.demolab\.com)\b/i;

function isShieldUrl(url: string): boolean {
  return SHIELD_URL_REGEX.test(url.trim());
}

function decodeShieldSegment(seg: string): string {
  try {
    return decodeURIComponent(seg)
      .replace(/--/g, '\u0000')
      .replace(/__/g, '\u0001')
      .replace(/_/g, ' ')
      .replace(/\u0000/g, '-')
      .replace(/\u0001/g, '_');
  } catch {
    return seg.replace(/_/g, ' ');
  }
}

function parseShieldUrlToItem(src: string, alt: string, linkUrl?: string): ShieldItem {
  const cleanSrc = src.trim();
  const cleanAlt = (alt || '').trim();
  const cleanLink = linkUrl?.trim() || undefined;

  try {
    const u = new URL(cleanSrc);
    if (u.hostname.toLowerCase() === 'img.shields.io' && u.pathname.startsWith('/badge/')) {
      const rawSpec = u.pathname.slice('/badge/'.length).replace(/\.(svg|png)$/i, '');
      const segments: string[] = [];
      let buf = '';
      for (let i = 0; i < rawSpec.length; i++) {
        if (rawSpec[i] === '-' && rawSpec[i + 1] === '-') {
          buf += '--';
          i++;
        } else if (rawSpec[i] === '-') {
          segments.push(buf);
          buf = '';
        } else {
          buf += rawSpec[i];
        }
      }
      segments.push(buf);

      const styleParam = (u.searchParams.get('style') || 'for-the-badge') as ShieldItem['style'];
      const validStyles = new Set(['flat', 'flat-square', 'for-the-badge', 'plastic', 'social']);
      const style = validStyles.has(styleParam) ? styleParam : 'for-the-badge';
      const logo = u.searchParams.get('logo') || undefined;
      const logoColor = u.searchParams.get('logoColor') || undefined;
      const labelColor = u.searchParams.get('labelColor') || undefined;

      // Skip custom SVG data-URI logos back to directImageUrl so custom uploaded icons never break
      if (!logo || !logo.startsWith('data:')) {
        if (segments.length === 3) {
          const label = decodeShieldSegment(segments[0]);
          const message = decodeShieldSegment(segments[1]);
          const color = segments[2] || '65a30d';
          return {
            id: createUid('sh'),
            kind: 'static',
            title: cleanAlt || (label ? `${label}: ${message}` : message),
            label,
            message,
            color,
            labelColor,
            style,
            logo,
            logoColor,
            linkUrl: cleanLink,
            alt: cleanAlt || undefined,
          };
        }
        if (segments.length === 2) {
          const message = decodeShieldSegment(segments[0]);
          const color = segments[1] || '65a30d';
          return {
            id: createUid('sh'),
            kind: 'static',
            title: cleanAlt || message,
            label: '',
            message,
            color,
            labelColor,
            style,
            logo,
            logoColor,
            linkUrl: cleanLink,
            alt: cleanAlt || undefined,
          };
        }
      }
    }
  } catch {
    // Fall back to directImageUrl
  }

  return {
    id: createUid('sh'),
    kind: 'dynamic-custom',
    title: cleanAlt || 'Badge',
    label: cleanAlt || 'Badge',
    message: '',
    color: '65a30d',
    style: 'for-the-badge',
    directImageUrl: cleanSrc,
    alt: cleanAlt || 'Badge',
    linkUrl: cleanLink,
  };
}

function extractTagAttr(attrs: string, name: string): string {
  const regex = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const m = attrs.match(regex);
  return m ? (m[1] ?? m[2] ?? '') : '';
}

function extractShieldsFromSnippet(snippet: string): ShieldItem[] {
  const results: ShieldItem[] = [];
  const tokenRegex =
    /<br\s*\/?>|  \r?\n|<a\b([^>]*)>\s*<img\b([^>]*)>\s*<\/a>|<img\b([^>]*)>|\[!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/gi;

  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(snippet)) !== null) {
    const raw = match[0];
    if (/^<br/i.test(raw) || /^  \r?\n$/.test(raw)) {
      if (results.length > 0 && results[results.length - 1].kind !== 'break') {
        results.push({
          id: createUid('brk'),
          kind: 'break',
          title: 'Row Break',
          label: '',
          message: '',
          color: '',
          style: 'for-the-badge',
        });
      }
      continue;
    }

    if (match[1] !== undefined && match[2] !== undefined) {
      const href = extractTagAttr(match[1], 'href');
      const src = extractTagAttr(match[2], 'src');
      const alt = extractTagAttr(match[2], 'alt');
      if (src && isShieldUrl(src)) {
        results.push(parseShieldUrlToItem(src, alt, href));
      }
      continue;
    }

    if (match[3] !== undefined) {
      const src = extractTagAttr(match[3], 'src');
      const alt = extractTagAttr(match[3], 'alt');
      if (src && isShieldUrl(src)) {
        results.push(parseShieldUrlToItem(src, alt));
      }
      continue;
    }

    if (match[5] !== undefined && match[6] !== undefined) {
      const alt = match[4] || '';
      const src = match[5];
      const href = match[6];
      if (isShieldUrl(src)) {
        results.push(parseShieldUrlToItem(src, alt, href));
      }
      continue;
    }

    if (match[8] !== undefined) {
      const alt = match[7] || '';
      const src = match[8];
      if (isShieldUrl(src)) {
        results.push(parseShieldUrlToItem(src, alt));
      }
    }
  }

  while (results.length > 0 && results[results.length - 1].kind === 'break') {
    results.pop();
  }
  return results;
}

function snippetIsOnlyShields(snippet: string): boolean {
  const tokenRegex =
    /<br\s*\/?>|<a\b[^>]*>\s*<img\b([^>]*)>\s*<\/a>|<img\b([^>]*)>|\[!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)\]\([^)\s]+(?:\s+"[^"]*")?\)|!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/gi;
  let foundShield = false;
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(snippet)) !== null) {
    const imgAttrs = match[1] ?? match[2];
    if (imgAttrs !== undefined) {
      const src = extractTagAttr(imgAttrs, 'src');
      if (!src || !isShieldUrl(src)) return false;
      foundShield = true;
    } else if (match[3] || match[4]) {
      const src = match[3] || match[4];
      if (!isShieldUrl(src)) return false;
      foundShield = true;
    }
  }
  if (!foundShield) return false;

  const leftover = snippet
    .replace(tokenRegex, '')
    .replace(/<\/?p(?:\s+[^>]*)?>/gi, '')
    .replace(/&nbsp;|[·•|,\s]/gi, '');
  return leftover.length === 0;
}

export function markdownToTiptapHtml(markdown: string): string {
  if (!markdown.trim()) return '<p></p>';

  // Protect fenced code blocks from HTML/badge rewriting
  const codeBlocks: string[] = [];
  const customHtmlBlocks: string[] = [];
  let transformed = markdown.replace(/```[\s\S]*?```/g, (block) => {
    const token = `@@MDSTUDIO_CODE_BLOCK_${codeBlocks.length}@@`;
    codeBlocks.push(block);
    return token;
  });

  const restoreCodeTokens = (text: string) =>
    text.replace(
      /@@MDSTUDIO_CODE_BLOCK_(\d+)@@/g,
      (_m, idxStr) => codeBlocks[Number(idxStr)] || ''
    );

  // Convert <details><summary>...</summary>...</details> into Collapsible blocks
  transformed = transformed.replace(
    /<details(\s+open(?:\s*=\s*(?:"[^"]*"|'[^']*'|true))?)?\s*>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi,
    (_full, openAttr, rawSummary, rawBody) => {
      const titleText = String(rawSummary || 'Click to expand')
        .replace(/<[^>]+>/g, '')
        .trim();
      const restoredBody = restoreCodeTokens(String(rawBody || '').trim());
      const bodyHtml = restoredBody
        ? (marked.parse(restoredBody, { async: false, gfm: true }) as string)
        : '<p></p>';
      const token = `\n\n@@MDSTUDIO_CUSTOM_BLOCK_${customHtmlBlocks.length}@@\n\n`;
      customHtmlBlocks.push(
        `<div data-type="collapsible" data-title="${escapeHtml(titleText || 'Click to expand')}" data-open="${openAttr ? 'true' : 'false'}">${bodyHtml}</div>`
      );
      return token;
    }
  );

  // Convert GitHub Alerts (> [!NOTE] / [!TIP] / [!IMPORTANT] / [!WARNING] / [!CAUTION])
  transformed = transformed.replace(
    /(?:^|\n)([ \t]*>[ \t]*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:\r?\n[ \t]*>.*)*)/gi,
    (_full, alertBlock, rawKind) => {
      const lines = String(alertBlock).split(/\r?\n/);
      const bodyMd = lines
        .slice(1)
        .map((l) => l.replace(/^[ \t]*>[ \t]?/, ''))
        .join('\n')
        .trim();
      const restoredBody = restoreCodeTokens(bodyMd);
      const bodyHtml = restoredBody
        ? (marked.parse(restoredBody, { async: false, gfm: true }) as string)
        : '<p></p>';
      const kind = String(rawKind || 'NOTE').toUpperCase();
      const token = `\n\n@@MDSTUDIO_CUSTOM_BLOCK_${customHtmlBlocks.length}@@\n\n`;
      customHtmlBlocks.push(
        `<div data-type="github-callout" data-kind="${kind}">${bodyHtml}</div>`
      );
      return token;
    }
  );

  // Convert pure anchor-link TOC list blocks (- [Section](#section) with optional indent) back to SectionNavbar (TOC)
  transformed = transformed.replace(
    /(?:^|\n)((?:[ \t]*[-*][ \t]+\[[^\]]+\]\(#[^)\s]+\)[ \t]*(?:\r?\n|$)){2,})/g,
    (full, listBlock) => {
      const lines = String(listBlock)
        .split(/\r?\n/)
        .map((l) => l.replace(/\r$/, ''))
        .filter((l) => l.trim().length > 0);
      const tocItems: NavLinkItem[] = [];
      for (const l of lines) {
        const m = l.match(/^([ \t]*)[-*][ \t]+\[([^\]]+)\]\((#[^)\s]+)\)[ \t]*$/);
        if (!m) return full;
        const spaces = m[1].replace(/\t/g, '  ').length;
        const depth = Math.floor(spaces / 2);
        tocItems.push({
          id: createUid('nav'),
          label: m[2].trim(),
          href: m[3].trim(),
          level: 2 + depth,
          enabled: true,
        });
      }
      if (tocItems.length < 2) return full;
      return `\n<div data-type="section-navbar" data-layout="toc" data-align="left" data-separator="·" data-items="${encodeAttrJson(tocItems)}"></div>\n`;
    }
  );

  transformed = transformed.replace(
    /(?:^|\n)((?:[ \t]*[-*][ \t]+(?:<!---|<!--.*?-->)?(?:\[!\[[^\]]*\]\([^)]+\)\]\([^)]+\)|!\[[^\]]*\]\([^)]+\)|<a\b[^>]*>\s*<img\b[^>]*>\s*<\/a>|<img\b[^>]*>)[ \t]*(?:\n|$))+)/g,
    (full, listBlock) => {
      const shields = extractShieldsFromSnippet(listBlock);
      if (shields.length > 0 && shields.some((s) => s.kind !== 'break')) {
        return `\n<div data-type="shield-row" data-align="stack" data-format="markdown" data-items="${encodeAttrJson(shields)}"></div>\n`;
      }
      return full;
    }
  );

  transformed = transformed.replace(
    /<div\s+align="(left|center|right)"[^>]*>([\s\S]*?)<\/div>/gi,
    (full, alignAttr, inner) => {
      if (/<table\b/i.test(inner)) return full;
      if (snippetIsOnlyShields(inner)) {
        const shields = extractShieldsFromSnippet(inner);
        if (shields.length > 0) {
          return `<div data-type="shield-row" data-align="${alignAttr.toLowerCase()}" data-format="markdown" data-items="${encodeAttrJson(shields)}"></div>`;
        }
      }
      return full;
    }
  );

  transformed = transformed.replace(
    /<p(?:\s+align="(left|center|right)")?>([\s\S]*?)<\/p>/gi,
    (full, alignAttr, inner) => {
      if (snippetIsOnlyShields(inner)) {
        const shields = extractShieldsFromSnippet(inner);
        if (shields.length > 0) {
          const align = (alignAttr || 'center').toLowerCase();
          return `<div data-type="shield-row" data-align="${align}" data-format="markdown" data-items="${encodeAttrJson(shields)}"></div>`;
        }
      }
      // Section Navbar <p align="center"><a href="#...">Label</a> &middot; ...</p>
      if (!/<img\b/i.test(inner)) {
        const anchorRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
        const navItems: NavLinkItem[] = [];
        let m: RegExpExecArray | null;
        while ((m = anchorRegex.exec(inner)) !== null) {
          const href = extractTagAttr(m[1], 'href');
          const label = m[2].replace(/<[^>]+>/g, '').trim();
          if (href && label) {
            navItems.push({
              id: createUid('nav'),
              label,
              href,
              enabled: true,
              isCustom: !href.startsWith('#'),
            });
          }
        }
        if (navItems.length >= 2) {
          const leftover = inner
            .replace(anchorRegex, '')
            .replace(/&nbsp;|&middot;|&bull;|[·•|/\s]/gi, '');
          if (leftover.length === 0) {
            const detectedSep = inner.includes('&bull;') || inner.includes('•')
              ? '•'
              : inner.includes('|')
                ? '|'
                : inner.includes('/')
                  ? '/'
                  : '·';
            const align = (alignAttr || 'center').toLowerCase();
            return `<div data-type="section-navbar" data-layout="navbar" data-align="${align}" data-separator="${detectedSep}" data-items="${encodeAttrJson(navItems)}"></div>`;
          }
        }
      }
      // Single image <p align="center"><img .../></p> -> 1-col imageGrid (preserving width!)
      const singleImg = inner.match(/<img\s+[^>]*src="([^"]*)"[^>]*>/i);
      if (singleImg && !inner.includes('<a ')) {
        const altMatch = singleImg[0].match(/alt="([^"]*)"/i);
        const widthMatch = singleImg[0].match(/width="([^"]*)"/i);
        const capMatch = inner.match(/<sub>(?:<b>)?([\s\S]*?)(?:<\/b>)?<\/sub>/i);
        const rawSrc =
          singleImg[1] === IMAGE_PLACEHOLDER_FALLBACK_URL ||
          /\/placeholders\/image-[1-4]\.svg$/i.test(singleImg[1]) ||
          singleImg[1].includes('placehold.co/640x360/faf7f2/90620a.png')
            ? ''
            : singleImg[1];
        const slot: ImageSlot = {
          id: createUid('slot'),
          src: rawSrc,
          alt: altMatch?.[1] || 'Image',
          caption: capMatch ? capMatch[1].replace(/<[^>]+>/g, '').trim() : '',
          linkUrl: '',
        };
        const align =
          alignAttr === 'left'
            ? 'left'
            : alignAttr === 'right'
              ? 'right'
              : 'center';
        const width = widthMatch?.[1] || '100%';
        return `<div data-type="image-grid" data-layout="1-col" data-mode="html-table" data-align="${align}" data-width="${escapeHtml(width)}" data-captions="true" data-slots="${encodeAttrJson([slot])}"></div>`;
      }
      if (alignAttr) {
        const normalizedInner = /\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`/.test(inner)
          ? (marked.parseInline(inner.trim(), { async: false, gfm: true }) as string)
          : inner;
        return `<p style="text-align: ${alignAttr.toLowerCase()}">${normalizedInner}</p>`;
      }
      return full;
    }
  );

  transformed = transformed.replace(
    /<h([1-4])\s+align="(left|center|right)"[^>]*>([\s\S]*?)<\/h\1>/gi,
    (_full, level, alignAttr, inner) => {
      const normalizedInner = /\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`/.test(inner)
        ? (marked.parseInline(inner.trim(), { async: false, gfm: true }) as string)
        : inner;
      return `<h${level} style="text-align: ${alignAttr.toLowerCase()}">${normalizedInner}</h${level}>`;
    }
  );

  transformed = transformed.replace(
    /(?:<div(?:\s+align="(left|center)")?>\s*)?<table>([\s\S]*?)<\/table>(?:\s*<\/div>)?/gi,
    (full, alignAttr, tableInner) => {
      const slots: ImageSlot[] = [];
      let detectedWidth = '100%';
      const tdRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
      let tdMatch: RegExpExecArray | null;
      while ((tdMatch = tdRegex.exec(tableInner)) !== null) {
        const cell = tdMatch[1];
        const imgMatch = cell.match(/<img\s+[^>]*src="([^"]*)"[^>]*>/i);
        if (imgMatch) {
          const altMatch = imgMatch[0].match(/alt="([^"]*)"/i);
          const widthMatch = imgMatch[0].match(/width="([^"]*)"/i);
          if (widthMatch?.[1]) detectedWidth = widthMatch[1];
          const capMatch = cell.match(/<sub>(?:<b>)?([\s\S]*?)(?:<\/b>)?<\/sub>/i);
          const rawSrc =
            imgMatch[1] === IMAGE_PLACEHOLDER_FALLBACK_URL ||
            /\/placeholders\/image-[1-4]\.svg$/i.test(imgMatch[1]) ||
            imgMatch[1].includes('placehold.co/640x360/faf7f2/90620a.png')
              ? ''
              : imgMatch[1];
          slots.push({
            id: createUid('slot'),
            src: rawSrc,
            alt: altMatch?.[1] || 'Image',
            caption: capMatch ? capMatch[1].replace(/<[^>]+>/g, '').trim() : '',
            linkUrl: '',
          });
        }
      }
      if (slots.length >= 2) {
        const layout: ImageGridLayout =
          slots.length === 3 ? '3-col' : slots.length >= 4 ? '2x2' : '2-col';
        const align =
          alignAttr === 'left'
            ? 'left'
            : alignAttr === 'right'
              ? 'right'
              : 'center';
        return `<div data-type="image-grid" data-layout="${layout}" data-mode="html-table" data-align="${align}" data-width="${escapeHtml(detectedWidth)}" data-captions="true" data-slots="${encodeAttrJson(slots.slice(0, 4))}"></div>`;
      }
      return full;
    }
  );

  // Convert standalone Markdown/inline shield lines (without <p align="...">) into editable ShieldRows
  const rawLines = transformed.split(/\r?\n/);
  const rebuiltLines: string[] = [];
  let pendingBadgeLines: string[] = [];

  const flushBadgeLines = () => {
    if (pendingBadgeLines.length === 0) return;
    const joined = pendingBadgeLines.join('\n');
    const shields = extractShieldsFromSnippet(joined);
    if (shields.length > 0 && shields.some((s) => s.kind !== 'break')) {
      rebuiltLines.push(
        `<div data-type="shield-row" data-align="left" data-format="markdown" data-items="${encodeAttrJson(shields)}"></div>`
      );
    } else {
      rebuiltLines.push(...pendingBadgeLines);
    }
    pendingBadgeLines = [];
  };

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (
      trimmed &&
      !trimmed.startsWith('<div data-type=') &&
      !trimmed.startsWith('<p') &&
      !trimmed.startsWith('</p') &&
      !trimmed.startsWith('<table') &&
      !trimmed.startsWith('</table') &&
      !trimmed.startsWith('<tr') &&
      !trimmed.startsWith('<td') &&
      snippetIsOnlyShields(line)
    ) {
      pendingBadgeLines.push(line);
    } else {
      flushBadgeLines();
      // Check standalone Markdown section-navbar line: [Features](#features) · [Usage](#usage)
      const mdLinkRegex = /(?<!!)\[([^\]]+)\]\(([^)\s]+)\)/g;
      const mdLinks: NavLinkItem[] = [];
      let lm: RegExpExecArray | null;
      while ((lm = mdLinkRegex.exec(trimmed)) !== null) {
        mdLinks.push({
          id: createUid('nav'),
          label: lm[1].trim(),
          href: lm[2].trim(),
          enabled: true,
          isCustom: !lm[2].trim().startsWith('#'),
        });
      }
      if (mdLinks.length >= 2) {
        const leftover = trimmed
          .replace(mdLinkRegex, '')
          .replace(/[·•|/\s]/g, '');
        if (leftover.length === 0) {
          const sep = trimmed.includes('•')
            ? '•'
            : trimmed.includes('|')
              ? '|'
              : trimmed.includes('/')
                ? '/'
                : '·';
          rebuiltLines.push(
            `<div data-type="section-navbar" data-layout="navbar" data-align="left" data-separator="${sep}" data-items="${encodeAttrJson(mdLinks)}"></div>`
          );
          continue;
        }
      }

      // Preserve standalone Markdown image ![alt](src) or <img> tag as a 1-col ImageGrid so Tiptap never drops it
      const standaloneMdImg = trimmed.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/);
      if (standaloneMdImg && !isShieldUrl(standaloneMdImg[2])) {
        const slot: ImageSlot = {
          id: createUid('slot'),
          src: standaloneMdImg[2].trim(),
          alt: standaloneMdImg[1].trim() || 'Image',
          caption: '',
          linkUrl: '',
        };
        rebuiltLines.push(
          `<div data-type="image-grid" data-layout="1-col" data-mode="markdown-table" data-align="left" data-width="100%" data-captions="true" data-slots="${encodeAttrJson([slot])}"></div>`
        );
        continue;
      }

      const standaloneHtmlImg = trimmed.match(/^<img\s+([^>]*?)\/?>$/i);
      if (standaloneHtmlImg) {
        const imgSrc = extractTagAttr(standaloneHtmlImg[1], 'src');
        if (imgSrc && !isShieldUrl(imgSrc)) {
          const imgAlt = extractTagAttr(standaloneHtmlImg[1], 'alt') || 'Image';
          const imgWidth = extractTagAttr(standaloneHtmlImg[1], 'width') || '100%';
          const slot: ImageSlot = {
            id: createUid('slot'),
            src: imgSrc,
            alt: imgAlt,
            caption: '',
            linkUrl: '',
          };
          rebuiltLines.push(
            `<div data-type="image-grid" data-layout="1-col" data-mode="html-table" data-align="center" data-width="${escapeHtml(imgWidth)}" data-captions="true" data-slots="${encodeAttrJson([slot])}"></div>`
          );
          continue;
        }
      }

      rebuiltLines.push(line);
    }
  }
  flushBadgeLines();
  transformed = rebuiltLines.join('\n');

  transformed = restoreCodeTokens(transformed);

  let htmlOut = marked.parse(transformed, { async: false, gfm: true }) as string;
  htmlOut = htmlOut.replace(
    /(?:<p>\s*)?@@MDSTUDIO_CUSTOM_BLOCK_(\d+)@@(?:\s*<\/p>)?/g,
    (_m, idxStr) => customHtmlBlocks[Number(idxStr)] || ''
  );
  return htmlOut;
}

export const INITIAL_README_MARKDOWN = `# Project Title

A clear, concise description of what your project does and why developers love it.

---

## Screenshots

## Key Features

- Fast and lightweight setup
- Clean, responsive layout
- Ready to deploy anywhere

## Getting Started

\`\`\`bash
npm install
npm run dev
\`\`\`
`;
