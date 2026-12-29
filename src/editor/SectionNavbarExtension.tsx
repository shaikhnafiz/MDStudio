import React, { useState } from 'react';
import { mergeAttributes, Node } from '@tiptap/core';
import { NodeViewProps, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Check,
  List,
  Navigation,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { CursorSafeInput } from '../components/ui/CursorSafeInput';
import { extractHeadingNavItems, NavLinkItem } from '../utils/headingSlug';
import { createUid } from '../utils/shieldUrl';

export type NavLayout = 'navbar' | 'toc';
export type NavAlign = 'left' | 'center' | 'right';
export type NavSeparator = '·' | '|' | '•' | '/';

const SEPARATORS: NavSeparator[] = ['·', '|', '•', '/'];

const SectionNavbarNodeView: React.FC<NodeViewProps> = ({
  node,
  editor,
  updateAttributes,
  deleteNode,
  selected,
}) => {
  const items = (node.attrs.items as NavLinkItem[]) || [];
  const layout = (node.attrs.layout as NavLayout) || 'navbar';
  const align = (node.attrs.align as NavAlign) || 'center';
  const separator = (node.attrs.separator as NavSeparator) || '·';

  const [editingOpen, setEditingOpen] = useState(false);

  const enabledItems = items.filter(
    (it) => it.enabled && it.label.trim() && it.href.trim()
  );

  const handleSyncHeadings = () => {
    const freshHeadings = extractHeadingNavItems(editor);
    const existingByHref = new Map<string, NavLinkItem>();
    items.forEach((it) => {
      if (!it.isCustom) existingByHref.set(it.href, it);
    });

    const mergedHeadings: NavLinkItem[] = freshHeadings.map((h) => {
      const prev = existingByHref.get(h.href);
      return prev
        ? { ...prev, label: prev.label || h.label, level: h.level }
        : h;
    });

    const customLinks = items.filter((it) => it.isCustom);
    updateAttributes({
      items: [...mergedHeadings, ...customLinks],
    });
  };

  const updateItem = (id: string, patch: Partial<NavLinkItem>) => {
    updateAttributes({
      items: items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    });
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    updateAttributes({ items: next });
  };

  const removeItem = (id: string) => {
    updateAttributes({
      items: items.filter((it) => it.id !== id),
    });
  };

  const addCustomItem = () => {
    updateAttributes({
      items: [
        ...items,
        {
          id: createUid('nav'),
          label: 'Live Demo',
          href: 'https://example.com',
          enabled: true,
          isCustom: true,
        },
      ],
    });
    setEditingOpen(true);
  };

  const jumpToHeadingHref = (href: string) => {
    if (!href.startsWith('#')) return;
    const targetSlug = href.slice(1);
    const fresh = extractHeadingNavItems(editor, 6);
    const idxMatch = fresh.findIndex((h) => h.href === `#${targetSlug}`);
    if (idxMatch === -1) return;
    let seen = -1;
    let targetPos: number | null = null;
    editor.state.doc.descendants((n, pos) => {
      if (n.type.name === 'heading' && n.textContent.trim()) {
        const lvl = Number(n.attrs?.level || 1);
        if (lvl >= 2 || fresh[0]?.level === 1) {
          seen++;
          if (seen === idxMatch && targetPos === null) {
            targetPos = pos;
          }
        }
      }
      return targetPos === null;
    });
    if (targetPos !== null) {
      const dom = editor.view.nodeDOM(targetPos);
      if (dom instanceof HTMLElement) {
        dom.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  };

  const baseLevel = enabledItems.reduce((min, it) => {
    const lvl = it.level ?? 2;
    return lvl < min ? lvl : min;
  }, 6);

  const alignCls =
    align === 'center'
      ? 'justify-center text-center'
      : align === 'right'
        ? 'justify-end text-right'
        : 'justify-start text-left';

  return (
    <NodeViewWrapper
      contentEditable={false}
      onClick={(e: React.MouseEvent) => e.stopPropagation()}
      className={`squircle my-5 border p-4 transition ${
        selected
          ? 'border-[#10B981] bg-white'
          : 'border-[#CBD5E1] bg-[#F8FAFC]'
      }`}
    >
      {/* Top Toolbar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 pr-1 text-xs font-bold text-[#064E3B]">
            <Navigation className="h-3.5 w-3.5 text-[#059669]" />
            Section Navbar
          </span>

          {/* Layout Toggle */}
          <div className="flex items-center rounded-lg border border-[#CBD5E1] bg-white p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => updateAttributes({ layout: 'navbar' })}
              className={`rounded-md px-2 py-1 transition ${
                layout === 'navbar'
                  ? 'bg-[#059669] text-white'
                  : 'text-[#334155] hover:text-[#065F46]'
              }`}
            >
              Navbar
            </button>
            <button
              type="button"
              onClick={() => updateAttributes({ layout: 'toc' })}
              className={`flex items-center gap-1 rounded-md px-2 py-1 transition ${
                layout === 'toc'
                  ? 'bg-[#059669] text-white'
                  : 'text-[#334155] hover:text-[#065F46]'
              }`}
            >
              <List className="h-3 w-3" />
              TOC
            </button>
          </div>

          {layout === 'navbar' && (
            <>
              {/* Alignment */}
              <div className="flex items-center rounded-lg border border-[#CBD5E1] bg-white p-0.5">
                <button
                  type="button"
                  title="Align Left"
                  onClick={() => updateAttributes({ align: 'left' })}
                  className={`rounded-md p-1 transition ${
                    align === 'left'
                      ? 'bg-[#059669] text-white'
                      : 'text-[#334155] hover:text-[#065F46]'
                  }`}
                >
                  <AlignLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Align Center"
                  onClick={() => updateAttributes({ align: 'center' })}
                  className={`rounded-md p-1 transition ${
                    align === 'center'
                      ? 'bg-[#059669] text-white'
                      : 'text-[#334155] hover:text-[#065F46]'
                  }`}
                >
                  <AlignCenter className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Align Right"
                  onClick={() => updateAttributes({ align: 'right' })}
                  className={`rounded-md p-1 transition ${
                    align === 'right'
                      ? 'bg-[#059669] text-white'
                      : 'text-[#334155] hover:text-[#065F46]'
                  }`}
                >
                  <AlignRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Separator Picker */}
              <div className="flex items-center rounded-lg border border-[#CBD5E1] bg-white p-0.5 text-xs font-bold">
                {SEPARATORS.map((sep) => (
                  <button
                    key={sep}
                    type="button"
                    title={`Separator: ${sep}`}
                    onClick={() => updateAttributes({ separator: sep })}
                    className={`rounded-md px-2 py-0.5 transition ${
                      separator === sep
                        ? 'bg-[#DCFCE7] text-[#065F46]'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {sep}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleSyncHeadings}
            title="Re-scan headings from README"
            className="squircle-sm inline-flex items-center gap-1 border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-xs font-semibold text-[#065F46] transition hover:bg-[#DCFCE7]"
          >
            <RefreshCw className="h-3 w-3 text-[#059669]" />
            <span>Sync Sections</span>
          </button>

          <button
            type="button"
            onClick={() => setEditingOpen((v) => !v)}
            className={`squircle-sm inline-flex items-center gap-1 border px-2.5 py-1 text-xs font-semibold transition ${
              editingOpen
                ? 'border-[#059669] bg-[#059669] text-white'
                : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#10B981] hover:bg-[#ECFDF5] hover:text-[#065F46]'
            }`}
          >
            <Pencil className="h-3 w-3" />
            <span>{editingOpen ? 'Done' : 'Customize'}</span>
          </button>

          <button
            type="button"
            title="Delete section navbar"
            onClick={deleteNode}
            className="rounded-lg p-1 text-[#DC2626] hover:bg-[#FEF2F2]"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Rendered Preview Strip */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
        {enabledItems.length === 0 ? (
          <div className="flex flex-wrap items-center justify-center gap-2 py-1 text-xs text-[#64748B]">
            <span>No section links selected yet.</span>
            <button
              type="button"
              onClick={handleSyncHeadings}
              className="font-semibold text-[#059669] underline"
            >
              Sync Headings
            </button>
            <span>or</span>
            <button
              type="button"
              onClick={addCustomItem}
              className="font-semibold text-[#059669] underline"
            >
              Add Custom Link
            </button>
          </div>
        ) : layout === 'toc' ? (
          <ul className="space-y-1 pl-4 text-sm font-medium text-[#059669]">
            {enabledItems.map((it) => {
              const depth = Math.max(0, (it.level ?? baseLevel) - baseLevel);
              return (
                <li
                  key={it.id}
                  style={{ marginLeft: `${depth * 20}px` }}
                  className={depth === 0 ? 'list-disc' : depth === 1 ? 'list-[circle]' : 'list-[square]'}
                >
                  <button
                    type="button"
                    onClick={() => jumpToHeadingHref(it.href)}
                    className="text-left underline underline-offset-2 hover:text-[#047857]"
                  >
                    {it.label}
                  </button>
                  <span className="ml-2 font-code text-[11px] text-[#94A3B8]">
                    {it.href}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold ${alignCls}`}>
            {enabledItems.map((it, idx) => (
              <React.Fragment key={it.id}>
                {idx > 0 && (
                  <span className="select-none text-[#94A3B8]">{separator}</span>
                )}
                <button
                  type="button"
                  onClick={() => jumpToHeadingHref(it.href)}
                  className="text-[#059669] underline underline-offset-3 hover:text-[#047857]"
                >
                  {it.label}
                </button>
              </React.Fragment>
            ))}
          </div>
        )}
      </div>

      {/* Customize Links Panel */}
      {editingOpen && (
        <div className="mt-3 space-y-2 border-t border-[#E2E8F0] pt-3">
          {items.map((it, idx) => (
            <div
              key={it.id}
              className="flex flex-wrap items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white p-2"
            >
              <button
                type="button"
                onClick={() => updateItem(it.id, { enabled: !it.enabled })}
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                  it.enabled
                    ? 'border-[#059669] bg-[#059669] text-white'
                    : 'border-[#CBD5E1] bg-white'
                }`}
              >
                {it.enabled && <Check className="h-3.5 w-3.5" />}
              </button>

              <div className="min-w-[140px] flex-1">
                <CursorSafeInput
                  type="text"
                  value={it.label}
                  onChangeValue={(v) => updateItem(it.id, { label: v })}
                  placeholder="Link label"
                  className="squircle-sm h-8 w-full border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 text-xs font-semibold text-[#0F172A] focus:border-[#059669] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="min-w-[160px] flex-1">
                <CursorSafeInput
                  type="text"
                  value={it.href}
                  onChangeValue={(v) => updateItem(it.id, { href: v })}
                  placeholder="#section-slug or https://..."
                  className="font-code squircle-sm h-8 w-full border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 text-xs text-[#334155] focus:border-[#059669] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveItem(idx, -1)}
                  className="rounded p-1 text-[#475569] hover:bg-[#ECFDF5] disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === items.length - 1}
                  onClick={() => moveItem(idx, 1)}
                  className="rounded p-1 text-[#475569] hover:bg-[#ECFDF5] disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeItem(it.id)}
                  className="rounded p-1 text-[#DC2626] hover:bg-[#FEF2F2]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={addCustomItem}
            className="squircle-sm inline-flex items-center gap-1.5 border border-dashed border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1.5 text-xs font-semibold text-[#065F46] transition hover:bg-[#DCFCE7]"
          >
            <Plus className="h-3.5 w-3.5 text-[#059669]" />
            Add Custom Link (e.g. Live Demo / Report Bug)
          </button>
        </div>
      )}
    </NodeViewWrapper>
  );
};

export const SectionNavbarExtension = Node.create({
  name: 'sectionNavbar',
  group: 'block',
  atom: true,
  draggable: false,

  addAttributes() {
    return {
      items: {
        default: [],
        parseHTML: (el) => {
          const raw = el.getAttribute('data-items');
          if (!raw) return [];
          try {
            return JSON.parse(raw);
          } catch {
            return [];
          }
        },
      },
      layout: {
        default: 'navbar',
        parseHTML: (el) => el.getAttribute('data-layout') || 'navbar',
      },
      align: {
        default: 'center',
        parseHTML: (el) => el.getAttribute('data-align') || 'center',
      },
      separator: {
        default: '·',
        parseHTML: (el) => el.getAttribute('data-separator') || '·',
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="section-navbar"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'section-navbar',
        'data-layout': HTMLAttributes.layout || 'navbar',
        'data-align': HTMLAttributes.align || 'center',
        'data-separator': HTMLAttributes.separator || '·',
        'data-items': JSON.stringify(HTMLAttributes.items || []),
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(SectionNavbarNodeView, {
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement | null;
        return Boolean(target?.closest('button, input, select'));
      },
      ignoreMutation: () => true,
    });
  },
});
