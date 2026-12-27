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

function serializeImageGridAttrs(attrs: Record<string, unknown>): string {
  const layout = (attrs.layout as ImageGridLayout) || '2-col';
  const mode = (attrs.mode as ImageGridMode) || 'html-table';
  const align = (attrs.align as 'left' | 'center') || 'center';
  const width = (attrs.width as string) || '100%';
  const showCaptions = attrs.showCaptions !== false;
  const slots = (attrs.slots as ImageSlot[]) || [];

  const resolveSrc = (s: ImageSlot, slotNum: number) =>
    s.src?.trim() || getPlaceholderForSlot(slotNum);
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
  const align = (attrs.align as 'left' | 'center') || 'center';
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

function serializeListNode(node: JSONContent, ordered: boolean): string {
  const items = node.content || [];
  return items
    .map((li, idx) => {
      const prefix = ordered ? `${idx + 1}. ` : '- ';
      const firstPara = li.content?.[0];
      const text = serializeInlineContent(firstPara?.content);
      return `${prefix}${text}`;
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

export function serializeTiptapToMarkdown(doc: JSONContent): string {
  const children = doc.content || [];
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
        const inner = (node.content || [])
          .map((p) => serializeInlineContent(p.content))
          .join('\n');
        parts.push(
          inner
            .split('\n')
            .map((l) => `> ${l}`)
            .join('\n')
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
    }
  }

  return parts.filter((p) => p.trim().length > 0).join('\n\n');
}

function encodeAttrJson(obj: unknown): string {
  return escapeHtml(JSON.stringify(obj));
}

function extractShieldsFromSnippet(snippet: string): ShieldItem[] {
  const results: ShieldItem[] = [];
  const imgRegex = /<img\s+[^>]*src="([^"]+)"[^>]*alt="([^"]*)"[^>]*\/?>/gi;
  let match: RegExpExecArray | null;
  while ((match = imgRegex.exec(snippet)) !== null) {
    const src = match[1];
    const alt = match[2] || 'Badge';
    results.push({
      id: createUid('sh'),
      kind: 'dynamic-custom',
      title: alt,
      label: alt,
      message: '',
      color: '65a30d',
      style: 'for-the-badge',
      directImageUrl: src,
      alt,
    });
  }
  if (results.length > 0) return results;

  const mdRegex = /!\[([^\]]*)\]\((https:\/\/img\.shields\.io[^)]+|https:\/\/komarev\.com[^)]+)\)/gi;
  while ((match = mdRegex.exec(snippet)) !== null) {
    results.push({
      id: createUid('sh'),
      kind: 'dynamic-custom',
      title: match[1] || 'Badge',
      label: match[1] || 'Badge',
      message: '',
      color: '65a30d',
      style: 'for-the-badge',
      directImageUrl: match[2],
      alt: match[1] || 'Badge',
    });
  }
  return results;
}

export function markdownToTiptapHtml(markdown: string): string {
  if (!markdown.trim()) return '<p></p>';

  let transformed = markdown.replace(
    /(?:^|\n)((?:- \[?!\[[^\]]*\]\((?:https:\/\/img\.shields\.io|https:\/\/komarev\.com)[^)]+\)[^\n]*\n?)+)/g,
    (full, listBlock) => {
      const shields = extractShieldsFromSnippet(listBlock);
      if (shields.length > 0) {
        return `\n<div data-type="shield-row" data-align="stack" data-format="markdown" data-items="${encodeAttrJson(shields)}"></div>\n`;
      }
      return full;
    }
  );

  transformed = transformed.replace(
    /<p(?:\s+align="(left|center|right)")?>([\s\S]*?)<\/p>/gi,
    (full, alignAttr, inner) => {
      if (inner.includes('img.shields.io') || inner.includes('komarev.com')) {
        const shields = extractShieldsFromSnippet(inner);
        if (shields.length > 0) {
          const align = (alignAttr || 'center').toLowerCase();
          return `<div data-type="shield-row" data-align="${align}" data-format="markdown" data-items="${encodeAttrJson(shields)}"></div>`;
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
        const align = alignAttr === 'left' ? 'left' : 'center';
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
        const align = alignAttr === 'left' ? 'left' : 'center';
        return `<div data-type="image-grid" data-layout="${layout}" data-mode="html-table" data-align="${align}" data-width="${escapeHtml(detectedWidth)}" data-captions="true" data-slots="${encodeAttrJson(slots.slice(0, 4))}"></div>`;
      }
      return full;
    }
  );

  return marked.parse(transformed, { async: false, gfm: true }) as string;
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
