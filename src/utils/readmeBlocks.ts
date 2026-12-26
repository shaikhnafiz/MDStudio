import {
  ImageGridLayout,
  ImageSlot,
  ReadmeBlock,
  ShieldItem,
} from '../types/studio';
import { createUid, generateTrayCode } from './shieldUrl';

export const IMAGE_PLACEHOLDER_TEXT = 'Place your image here or give URL';
export const IMAGE_PLACEHOLDER_FALLBACK_URL =
  'https://placehold.co/640x360/f5efe6/78716c?text=Place+your+image+here+or+give+URL';

export function getSlotCountForLayout(layout: ImageGridLayout): number {
  switch (layout) {
    case '1-col':
      return 1;
    case '2-col':
      return 2;
    case '3-col':
      return 3;
    case '2x2':
      return 4;
  }
}

export function createEmptyImageSlot(index: number): ImageSlot {
  return {
    id: createUid('slot'),
    src: '',
    alt: `Image ${index + 1}`,
    caption: '',
    linkUrl: '',
  };
}

export function syncImageGridSlots(
  slots: ImageSlot[],
  layout: ImageGridLayout
): ImageSlot[] {
  const count = getSlotCountForLayout(layout);
  if (slots.length === count) return slots;
  if (slots.length > count) return slots.slice(0, count);
  const next = [...slots];
  while (next.length < count) {
    next.push(createEmptyImageSlot(next.length));
  }
  return next;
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

function serializeImageGridBlock(
  block: Extract<ReadmeBlock, { type: 'image-grid' }>
): string {
  const resolveSrc = (slot: ImageSlot) =>
    slot.src.trim() || IMAGE_PLACEHOLDER_FALLBACK_URL;
  const resolveAlt = (slot: ImageSlot) =>
    slot.alt.trim() || IMAGE_PLACEHOLDER_TEXT;

  if (block.layout === '1-col') {
    const slot = block.slots[0] || createEmptyImageSlot(0);
    const src = resolveSrc(slot);
    const alt = resolveAlt(slot);
    const imgHtml = `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" width="100%" />`;
    const wrapped = slot.linkUrl.trim()
      ? `<a href="${escapeHtml(slot.linkUrl.trim())}">${imgHtml}</a>`
      : imgHtml;

    if (block.align === 'center' || block.showCaptions) {
      const captionHtml =
        block.showCaptions && slot.caption.trim()
          ? `\n  <br />\n  <sub><b>${escapeHtml(slot.caption.trim())}</b></sub>`
          : '';
      return `<p align="${block.align}">\n  ${wrapped}${captionHtml}\n</p>`;
    }

    const mdImg = `![${alt}](${src})`;
    return slot.linkUrl.trim() ? `[${mdImg}](${slot.linkUrl.trim()})` : mdImg;
  }

  const cols = block.layout === '3-col' ? 3 : 2;
  const rows = chunk(block.slots, cols);

  if (block.mode === 'markdown-table') {
    const firstRow = rows[0] || [];
    const header = `| ${firstRow
      .map((s, i) => escapeMdCell(s.caption.trim() || s.alt.trim() || `Image ${i + 1}`))
      .join(' | ')} |`;
    const divider = `| ${firstRow.map(() => ':---:').join(' | ')} |`;
    const body = rows.map((row) => {
      const cells = row.map((slot) => {
        const md = `![${escapeMdCell(resolveAlt(slot))}](${resolveSrc(slot)})`;
        return slot.linkUrl.trim() ? `[${md}](${slot.linkUrl.trim()})` : md;
      });
      return `| ${cells.join(' | ')} |`;
    });
    return `${header}\n${divider}\n${body.join('\n')}`;
  }

  if (block.mode === 'html-inline') {
    const widthPct = cols === 3 ? '31%' : '48%';
    return rows
      .map((row) => {
        const imgs = row
          .map((slot) => {
            const img = `<img src="${escapeHtml(resolveSrc(slot))}" alt="${escapeHtml(resolveAlt(slot))}" width="${widthPct}" />`;
            return slot.linkUrl.trim()
              ? `  <a href="${escapeHtml(slot.linkUrl.trim())}">${img}</a>`
              : `  ${img}`;
          })
          .join('\n');
        const cap =
          block.showCaptions && row.some((s) => s.caption.trim())
            ? `\n  <br />\n  <sub>${row.map((s) => escapeHtml(s.caption.trim() || s.alt)).join(' &nbsp;|&nbsp; ')}</sub>`
            : '';
        return `<p align="${block.align}">\n${imgs}${cap}\n</p>`;
      })
      .join('\n\n');
  }

  // GitHub HTML Table
  const trs = rows
    .map((row) => {
      const tds = row
        .map((slot) => {
          const img = `<img src="${escapeHtml(resolveSrc(slot))}" alt="${escapeHtml(resolveAlt(slot))}" width="100%" />`;
          const wrapped = slot.linkUrl.trim()
            ? `<a href="${escapeHtml(slot.linkUrl.trim())}">${img}</a>`
            : img;
          const cap =
            block.showCaptions && slot.caption.trim()
              ? `<br />\n      <sub><b>${escapeHtml(slot.caption.trim())}</b></sub>`
              : '';
          return `    <td align="center" width="${Math.floor(100 / cols)}%">\n      ${wrapped}${cap}\n    </td>`;
        })
        .join('\n');
      return `  <tr>\n${tds}\n  </tr>`;
    })
    .join('\n');

  const tableHtml = `<table>\n${trs}\n</table>`;
  return block.align === 'center'
    ? `<div align="center">\n\n${tableHtml}\n\n</div>`
    : tableHtml;
}

/**
 * Serialize a list of rich README blocks into clean GitHub-ready Markdown.
 */
export function serializeBlocksToMarkdown(blocks: ReadmeBlock[]): string {
  return blocks
    .map((block) => {
      switch (block.type) {
        case 'heading': {
          const hashes = '#'.repeat(block.level);
          if (block.align === 'center') {
            return `<h${block.level} align="center">${escapeHtml(block.text)}</h${block.level}>`;
          }
          return `${hashes} ${block.text}`;
        }
        case 'paragraph': {
          if (block.align === 'center') {
            return `<p align="center">\n  ${block.text}\n</p>`;
          }
          return block.text;
        }
        case 'divider':
          return '---';
        case 'list':
          return block.items
            .map((item, idx) => (block.ordered ? `${idx + 1}. ${item}` : `- ${item}`))
            .join('\n');
        case 'quote':
          return block.text
            .split('\n')
            .map((line) => `> ${line}`)
            .join('\n');
        case 'code':
          return `\`\`\`${block.language || ''}\n${block.code}\n\`\`\``;
        case 'table': {
          const headerLine = `| ${block.headers.map(escapeMdCell).join(' | ')} |`;
          const sepLine = `| ${block.headers.map(() => '---').join(' | ')} |`;
          const rowLines = block.rows.map(
            (r) => `| ${r.map(escapeMdCell).join(' | ')} |`
          );
          return [headerLine, sepLine, ...rowLines].join('\n');
        }
        case 'image-grid':
          return serializeImageGridBlock(block);
        case 'shields':
          return generateTrayCode(block.items, block.align, block.format);
        case 'raw':
          return block.content;
      }
    })
    .filter((s) => s.trim().length > 0)
    .join('\n\n');
}

/**
 * Parse an uploaded or pasted Markdown README into visual ReadmeBlocks.
 */
export function parseMarkdownToBlocks(markdown: string): ReadmeBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReadmeBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const language = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      blocks.push({
        id: createUid('blk'),
        type: 'code',
        language,
        code: codeLines.join('\n'),
      });
      continue;
    }

    // Heading (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      blocks.push({
        id: createUid('blk'),
        type: 'heading',
        level: headingMatch[1].length as 1 | 2 | 3,
        text: headingMatch[2],
        align: 'left',
      });
      i++;
      continue;
    }

    // Centered HTML heading <h1 align="center">...</h1>
    const htmlHeadingMatch = trimmed.match(
      /^<h([1-3])(?:\s+align="(center|left)")?>(.*)<\/h\1>$/i
    );
    if (htmlHeadingMatch) {
      blocks.push({
        id: createUid('blk'),
        type: 'heading',
        level: Number(htmlHeadingMatch[1]) as 1 | 2 | 3,
        text: htmlHeadingMatch[3].replace(/<[^>]+>/g, ''),
        align: htmlHeadingMatch[2] === 'center' ? 'center' : 'left',
      });
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ id: createUid('blk'), type: 'divider' });
      i++;
      continue;
    }

    // HTML block (<div, <p, <table)
    if (/^<(div|p|table)\b/i.test(trimmed)) {
      const tagMatch = trimmed.match(/^<(div|p|table)\b/i);
      const tag = tagMatch ? tagMatch[1].toLowerCase() : 'div';
      const htmlLines: string[] = [line];
      let depth = 1;
      const openRe = new RegExp(`<${tag}\\b`, 'gi');
      const closeRe = new RegExp(`</${tag}>`, 'gi');
      const opensFirst = (line.match(openRe) || []).length;
      const closesFirst = (line.match(closeRe) || []).length;
      depth = opensFirst - closesFirst;
      i++;
      while (i < lines.length && depth > 0) {
        const cur = lines[i];
        htmlLines.push(cur);
        depth += (cur.match(openRe) || []).length;
        depth -= (cur.match(closeRe) || []).length;
        i++;
      }
      const htmlChunk = htmlLines.join('\n');

      // Detect if it's a shield block (contains shields.io or komarev)
      if (htmlChunk.includes('img.shields.io') || htmlChunk.includes('komarev.com')) {
        const parsedShields = extractShieldsFromHtml(htmlChunk);
        if (parsedShields.length > 0) {
          const alignMatch = htmlChunk.match(/align="(center|right|left)"/i);
          blocks.push({
            id: createUid('blk'),
            type: 'shields',
            items: parsedShields,
            align: (alignMatch?.[1]?.toLowerCase() as 'left' | 'center' | 'right') || 'center',
            format: 'markdown',
          });
          continue;
        }
      }

      blocks.push({
        id: createUid('blk'),
        type: 'raw',
        content: htmlChunk,
      });
      continue;
    }

    // Markdown Table
    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      /^\|?[\s:|-]+\|/.test(lines[i + 1].trim())
    ) {
      const parseRow = (rowStr: string) =>
        rowStr
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const headers = parseRow(trimmed);
      i += 2; // skip header & separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseRow(lines[i]));
        i++;
      }
      blocks.push({
        id: createUid('blk'),
        type: 'table',
        headers,
        rows: rows.length > 0 ? rows : [headers.map(() => '')],
      });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({
        id: createUid('blk'),
        type: 'quote',
        text: qLines.join('\n'),
      });
      continue;
    }

    // Unordered or ordered list
    if (/^([-*+]|\d+\.)\s+/.test(trimmed)) {
      const ordered = /^\d+\.\s+/.test(trimmed);
      const items: string[] = [];
      while (
        i < lines.length &&
        (ordered
          ? /^\d+\.\s+/.test(lines[i].trim())
          : /^[-*+]\s+/.test(lines[i].trim()))
      ) {
        items.push(lines[i].trim().replace(/^([-*+]|\d+\.)\s+/, ''));
        i++;
      }
      blocks.push({
        id: createUid('blk'),
        type: 'list',
        ordered,
        items,
      });
      continue;
    }

    // Standalone image line -> Image Grid 1-col
    const singleImgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (singleImgMatch) {
      blocks.push({
        id: createUid('blk'),
        type: 'image-grid',
        layout: '1-col',
        mode: 'html-table',
        align: 'center',
        showCaptions: false,
        slots: [
          {
            id: createUid('slot'),
            alt: singleImgMatch[1] || 'Image',
            src: singleImgMatch[2] === IMAGE_PLACEHOLDER_FALLBACK_URL ? '' : singleImgMatch[2],
            caption: '',
            linkUrl: '',
          },
        ],
      });
      i++;
      continue;
    }

    // Paragraph (collect contiguous non-empty lines until another block starts)
    const paraLines: string[] = [line];
    i++;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (
        !next ||
        next.startsWith('#') ||
        next.startsWith('```') ||
        next.startsWith('>') ||
        next.startsWith('|') ||
        /^< (div|p|table|h[1-3])/i.test(next) ||
        /^<(div|p|table|h[1-3])\b/i.test(next) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(next) ||
        /^([-*+]|\d+\.)\s+/.test(next)
      ) {
        break;
      }
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push({
      id: createUid('blk'),
      type: 'paragraph',
      text: paraLines.join('\n'),
      align: 'left',
    });
  }

  return blocks.length > 0
    ? blocks
    : [
        {
          id: createUid('blk'),
          type: 'paragraph',
          text: '',
          align: 'left',
        },
      ];
}

function extractShieldsFromHtml(html: string): ShieldItem[] {
  const results: ShieldItem[] = [];
  const imgRegex = /<img\s+[^>]*src="([^"]+)"[^>]*alt="([^"]*)"[^>]*\/?>/gi;
  let match: RegExpExecArray | null;
  while ((match = imgRegex.exec(html)) !== null) {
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
  return results;
}

export function createStarterReadmeBlocks(): ReadmeBlock[] {
  return [
    {
      id: createUid('blk'),
      type: 'heading',
      level: 1,
      text: 'Project Title',
      align: 'center',
    },
    {
      id: createUid('blk'),
      type: 'paragraph',
      text: 'A clear, concise description of what your project does and why developers love it.',
      align: 'center',
    },
    {
      id: createUid('blk'),
      type: 'divider',
    },
    {
      id: createUid('blk'),
      type: 'heading',
      level: 2,
      text: 'Screenshots',
      align: 'left',
    },
    {
      id: createUid('blk'),
      type: 'image-grid',
      layout: '2-col',
      mode: 'html-table',
      align: 'center',
      showCaptions: true,
      slots: [createEmptyImageSlot(0), createEmptyImageSlot(1)],
    },
    {
      id: createUid('blk'),
      type: 'heading',
      level: 2,
      text: 'Key Features',
      align: 'left',
    },
    {
      id: createUid('blk'),
      type: 'list',
      ordered: false,
      items: [
        'Fast and lightweight setup',
        'Clean, responsive layout',
        'Ready to deploy anywhere',
      ],
    },
    {
      id: createUid('blk'),
      type: 'heading',
      level: 2,
      text: 'Getting Started',
      align: 'left',
    },
    {
      id: createUid('blk'),
      type: 'code',
      language: 'bash',
      code: 'npm install\nnpm run dev',
    },
  ];
}
