import { Editor } from '@tiptap/react';
import { createUid } from './shieldUrl';

export interface NavLinkItem {
  id: string;
  label: string;
  href: string;
  level?: number;
  enabled: boolean;
  isCustom?: boolean;
}

/**
 * Generates a GitHub-compatible anchor slug from heading text.
 */
export function toGitHubHeadingSlug(
  rawText: string,
  usedCounts?: Map<string, number>
): string {
  const base = rawText
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s/g, '-');

  const cleanBase = base || 'section';
  if (!usedCounts) return cleanBase;

  const count = usedCounts.get(cleanBase) ?? 0;
  usedCounts.set(cleanBase, count + 1);
  return count === 0 ? cleanBase : `${cleanBase}-${count}`;
}

/**
 * Reads headings from the active Tiptap document and returns NavLinkItems.
 * - H1 is treated as the main title (excluded when H2-H4 sections exist).
 * - H2 is top-level section; H3/H4 are nested sub-sections in TOC mode.
 */
export function extractHeadingNavItems(
  editor: Editor,
  maxLevel = 4
): NavLinkItem[] {
  const usedCounts = new Map<string, number>();
  const items: NavLinkItem[] = [];

  editor.state.doc.descendants((node) => {
    if (node.type.name === 'heading') {
      const level = Number(node.attrs?.level || 1);
      const rawText = node.textContent.trim();
      if (!rawText) return true;

      // Always register slug in usedCounts to stay aligned with GitHub's full-doc anchor numbering
      const slug = toGitHubHeadingSlug(rawText, usedCounts);
      if (level >= 2 && level <= maxLevel) {
        items.push({
          id: createUid('nav'),
          label: rawText,
          href: `#${slug}`,
          level,
          enabled: true,
        });
      }
    }
    return true;
  });

  // If document has only H1 headings (no H2/H3/H4), include H1s so navbar/TOC isn't empty
  if (items.length === 0) {
    const h1Counts = new Map<string, number>();
    editor.state.doc.descendants((node) => {
      if (node.type.name === 'heading') {
        const rawText = node.textContent.trim();
        if (!rawText) return true;
        const slug = toGitHubHeadingSlug(rawText, h1Counts);
        items.push({
          id: createUid('nav'),
          label: rawText,
          href: `#${slug}`,
          level: 1,
          enabled: true,
        });
      }
      return true;
    });
  }

  return items;
}
