import React, { useEffect, useRef, useState } from 'react';
import { mergeAttributes, Node } from '@tiptap/core';
import { NodeViewProps, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Check,
  GripVertical,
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
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragItems, setDragItems] = useState<NavLinkItem[] | null>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dragItemsRef = useRef<NavLinkItem[] | null>(null);

  const displayItems = dragItems ?? items;

  const enabledItems = displayItems.filter(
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

  const handleStartRowDrag = (e: React.PointerEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    const initial = [...items];
    setDraggingId(id);
    setDragItems(initial);
    dragItemsRef.current = initial;

    const handleMove = (ev: PointerEvent) => {
      const current = dragItemsRef.current;
      if (!current) return;
      const fromIdx = current.findIndex((it) => it.id === id);
      if (fromIdx === -1) return;

      for (let i = 0; i < current.length; i++) {
        if (i === fromIdx) continue;
        const rowEl = rowRefs.current[current[i].id];
        if (!rowEl) continue;
        const rect = rowEl.getBoundingClientRect();
        const midY = rect.top + rect.height / 2;
        if (
          (i < fromIdx && ev.clientY < midY) ||
          (i > fromIdx && ev.clientY > midY)
        ) {
          const next = [...current];
          const [moved] = next.splice(fromIdx, 1);
          next.splice(i, 0, moved);
          dragItemsRef.current = next;
          setDragItems(next);
          break;
        }
      }
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      const finalList = dragItemsRef.current;
      setDraggingId(null);
      setDragItems(null);
      dragItemsRef.current = null;
      if (finalList) {
        updateAttributes({ items: finalList });
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  useEffect(() => {
    if (!editingOpen) {
      setDraggingId(null);
      setDragItems(null);
      dragItemsRef.current = null;
    }
  }, [editingOpen]);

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
      <div className="mb-3 flex flex-wrap items-center justify-between gap-1.5 border-b border-[#E2E8F0] pb-3 select-none">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 pr-0.5 text-[13px] font-bold text-[#064E3B]">
            <Navigation className="h-4 w-4 text-[#059669]" />
            Section Navbar
          </span>

          {/* Layout Flat Segmented Toggle */}
          <div className="section-toggle-track inline-flex items-center gap-0.5 rounded-xl p-1 text-[13px] font-semibold">
            <button
              type="button"
              onClick={() => updateAttributes({ layout: 'navbar' })}
              className={`section-toggle-btn rounded-lg px-2 py-1 ${
                layout === 'navbar' ? 'is-active' : ''
              }`}
            >
              Navbar
            </button>
            <button
              type="button"
              onClick={() => updateAttributes({ layout: 'toc' })}
              className={`section-toggle-btn flex items-center gap-1 rounded-lg px-2 py-1 ${
                layout === 'toc' ? 'is-active' : ''
              }`}
            >
              <List className="h-3.5 w-3.5" />
              TOC
            </button>
          </div>

          {layout === 'navbar' && (
            <>
              {/* Alignment Flat Segmented Toggle */}
              <div className="section-toggle-track inline-flex items-center gap-0.5 rounded-xl p-1">
                <button
                  type="button"
                  title="Align Left"
                  onClick={() => updateAttributes({ align: 'left' })}
                  className={`section-toggle-btn flex h-7 w-7 items-center justify-center rounded-lg ${
                    align === 'left' ? 'is-active' : ''
                  }`}
                >
                  <AlignLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="Align Center"
                  onClick={() => updateAttributes({ align: 'center' })}
                  className={`section-toggle-btn flex h-7 w-7 items-center justify-center rounded-lg ${
                    align === 'center' ? 'is-active' : ''
                  }`}
                >
                  <AlignCenter className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="Align Right"
                  onClick={() => updateAttributes({ align: 'right' })}
                  className={`section-toggle-btn flex h-7 w-7 items-center justify-center rounded-lg ${
                    align === 'right' ? 'is-active' : ''
                  }`}
                >
                  <AlignRight className="h-4 w-4" />
                </button>
              </div>

              {/* Separator Flat Segmented Toggle */}
              <div className="section-toggle-track inline-flex items-center gap-0.5 rounded-xl p-1 text-[13px] font-bold">
                {SEPARATORS.map((sep) => (
                  <button
                    key={sep}
                    type="button"
                    title={`Separator: ${sep}`}
                    onClick={() => updateAttributes({ separator: sep })}
                    className={`section-toggle-btn flex h-7 min-w-[26px] items-center justify-center rounded-lg px-1.5 ${
                      separator === sep ? 'is-active' : ''
                    }`}
                  >
                    {sep}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSyncHeadings}
            title="Re-scan headings from README"
            className="squircle-sm inline-flex items-center gap-1.5 border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1.5 text-[13px] font-semibold text-[#065F46] transition hover:bg-[#DCFCE7]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#059669]" />
            <span>Sync Sections</span>
          </button>

          <button
            type="button"
            onClick={() => setEditingOpen((v) => !v)}
            className={`squircle-sm inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-[13px] font-semibold transition ${
              editingOpen
                ? 'border-[#059669] bg-[#059669] text-white'
                : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#10B981] hover:bg-[#ECFDF5] hover:text-[#065F46]'
            }`}
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>{editingOpen ? 'Done' : 'Customize'}</span>
          </button>

          <button
            type="button"
            title="Delete section navbar"
            aria-label="Delete section navbar"
            onClick={deleteNode}
            className="section-delete-btn shrink-0"
          >
            <Trash2 className="h-[22px] w-[22px]" />
          </button>
        </div>
      </div>

      {/* Rendered Preview Strip */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 select-none">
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
        <div className="mt-3 space-y-2 border-t border-[#E2E8F0] pt-3 select-none">
          {displayItems.map((it) => {
            const isDragging = draggingId === it.id;
            return (
              <div
                key={it.id}
                ref={(el) => {
                  rowRefs.current[it.id] = el;
                }}
                className={`flex flex-wrap items-center gap-2 rounded-lg border p-2 transition ${
                  isDragging
                    ? 'border-[#10B981] bg-[#ECFDF5] shadow-sm'
                    : 'border-[#E2E8F0] bg-white'
                }`}
              >
                <div
                  data-nav-drag-handle="true"
                  title="Drag to reorder"
                  onPointerDown={(e) => handleStartRowDrag(e, it.id)}
                  className="flex h-7 w-6 shrink-0 cursor-grab items-center justify-center rounded text-[#94A3B8] transition hover:bg-[#ECFDF5] hover:text-[#059669] active:cursor-grabbing"
                >
                  <GripVertical className="h-4 w-4" />
                </div>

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

                <div className="min-w-[160px] flex-1">
                  <CursorSafeInput
                    type="text"
                    value={it.label}
                    onChangeValue={(v) => updateItem(it.id, { label: v })}
                    placeholder="Link label"
                    className="squircle-sm h-8 w-full border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 text-xs font-semibold text-[#0F172A] focus:border-[#059669] focus:bg-white focus:outline-none"
                  />
                </div>

                {it.isCustom && (
                  <div className="min-w-[160px] flex-1">
                    <CursorSafeInput
                      type="text"
                      value={it.href}
                      onChangeValue={(v) => updateItem(it.id, { href: v })}
                      placeholder="https://example.com"
                      className="font-code squircle-sm h-8 w-full border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 text-xs text-[#334155] focus:border-[#059669] focus:bg-white focus:outline-none"
                    />
                  </div>
                )}

                <button
                  type="button"
                  title="Remove link"
                  onClick={() => removeItem(it.id)}
                  className="section-delete-btn shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            );
          })}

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
        return Boolean(
          target?.closest('button, input, select, [data-nav-drag-handle="true"]')
        );
      },
      ignoreMutation: () => true,
    });
  },
});
