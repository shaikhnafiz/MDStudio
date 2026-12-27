import React, { useState } from 'react';
import { mergeAttributes, Node } from '@tiptap/core';
import { NodeViewProps, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronLeft,
  ChevronRight,
  CornerDownLeft,
  List,
  Pencil,
  X,
} from 'lucide-react';
import { CustomColorPicker } from '../components/ui/CustomColorPicker';
import { CustomSelect, SelectOption } from '../components/ui/CustomSelect';
import { CustomTooltip } from '../components/ui/CustomTooltip';
import { SimpleIconPicker } from '../components/ui/SimpleIconPicker';
import { Alignment, ShieldItem, ShieldStyle } from '../types/studio';
import { buildShieldImageUrl, createUid } from '../utils/shieldUrl';

interface RowBucket {
  rowIndex: number;
  breakItemId: string | null;
  items: { item: ShieldItem; flatIndex: number }[];
}

const STYLE_OPTIONS: SelectOption[] = [
  { value: 'for-the-badge', label: 'For The Badge' },
  { value: 'flat-square', label: 'Flat Square' },
  { value: 'flat', label: 'Flat' },
  { value: 'plastic', label: 'Plastic' },
  { value: 'social', label: 'Social' },
];

function groupIntoRowBuckets(items: ShieldItem[]): RowBucket[] {
  const buckets: RowBucket[] = [{ rowIndex: 0, breakItemId: null, items: [] }];
  items.forEach((item, flatIndex) => {
    if (item.kind === 'break') {
      buckets.push({
        rowIndex: buckets.length,
        breakItemId: item.id,
        items: [],
      });
    } else {
      buckets[buckets.length - 1].items.push({ item, flatIndex });
    }
  });
  return buckets;
}

const ShieldRowNodeView: React.FC<NodeViewProps> = ({
  node,
  updateAttributes,
  deleteNode,
  selected,
}) => {
  const items = (node.attrs.items as ShieldItem[]) || [];
  const align = (node.attrs.align as Alignment) || 'center';

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [hoverTargetId, setHoverTargetId] = useState<string | null>(null);
  const [dropTargetRow, setDropTargetRow] = useState<number | null>(null);
  const [editingDraft, setEditingDraft] = useState<ShieldItem | null>(null);
  const [, setLucideTick] = useState(0);

  const buckets = groupIntoRowBuckets(items);

  const commitItems = (next: ShieldItem[]) => {
    if (next.filter((i) => i.kind !== 'break').length === 0) {
      deleteNode();
    } else {
      updateAttributes({ items: next });
    }
  };

  const removeSingleShield = (id: string) => {
    if (editingDraft?.id === id) setEditingDraft(null);
    commitItems(items.filter((i) => i.id !== id));
  };

  const moveShieldStep = (flatIndex: number, delta: -1 | 1) => {
    const target = flatIndex + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(flatIndex, 1);
    next.splice(target, 0, moved);
    commitItems(next);
  };

  const moveShieldBeforeTarget = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    const sourceIdx = items.findIndex((i) => i.id === sourceId);
    if (sourceIdx === -1) return;
    const next = [...items];
    const [moved] = next.splice(sourceIdx, 1);
    const targetIdx = next.findIndex((i) => i.id === targetId);
    if (targetIdx === -1) {
      next.push(moved);
    } else {
      // Insert after target if dragging rightward from earlier in same row, else before
      const insertPos = sourceIdx <= targetIdx ? targetIdx + 1 : targetIdx;
      next.splice(insertPos, 0, moved);
    }
    commitItems(next);
  };

  const moveShieldToRow = (sourceId: string, targetRowIndex: number) => {
    const sourceIdx = items.findIndex((i) => i.id === sourceId);
    if (sourceIdx === -1) return;
    const next = [...items];
    const [moved] = next.splice(sourceIdx, 1);

    const breakIndices: number[] = [];
    next.forEach((it, idx) => {
      if (it.kind === 'break') breakIndices.push(idx);
    });

    if (targetRowIndex === 0) {
      const firstBreak = breakIndices[0];
      const insertAt = firstBreak !== undefined ? firstBreak : next.length;
      next.splice(insertAt, 0, moved);
    } else {
      const nextBreakIdx = breakIndices[targetRowIndex];
      const insertAt = nextBreakIdx !== undefined ? nextBreakIdx : next.length;
      next.splice(insertAt, 0, moved);
    }

    commitItems(next);
  };

  const addBreak = () => {
    updateAttributes({
      items: [
        ...items,
        {
          id: createUid('brk'),
          kind: 'break',
          title: 'Row Break',
          label: '',
          message: '',
          color: '',
          style: 'for-the-badge',
        },
      ],
    });
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDraft) return;
    const updatedTitle =
      editingDraft.kind === 'static'
        ? editingDraft.label
          ? `${editingDraft.label}: ${editingDraft.message}`
          : editingDraft.message
        : editingDraft.title;
    commitItems(
      items.map((it) =>
        it.id === editingDraft.id ? { ...editingDraft, title: updatedTitle } : it
      )
    );
    setEditingDraft(null);
  };

  const justifyCls =
    align === 'center'
      ? 'justify-center'
      : align === 'right'
        ? 'justify-end'
        : 'justify-start';

  const inputCls =
    'squircle-sm w-full border border-[#DDD4C0] bg-white px-3 py-1.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#D98A0F] focus:outline-none focus:ring-2 focus:ring-[#F6A612]/25';

  return (
    <NodeViewWrapper
      contentEditable={false}
      onClick={(e: React.MouseEvent) => e.stopPropagation()}
      className="group relative my-4"
    >
      {/* Zero-Gap Absolute Floating Pill Bar */}
      <div
        className={`absolute -top-9 left-1/2 z-30 -translate-x-1/2 transition-opacity ${
          selected || editingDraft
            ? 'pointer-events-auto opacity-100'
            : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100'
        }`}
      >
        <div className="squircle inline-flex items-center gap-1 border border-[#DFD6BF] bg-[#FCF9F0] px-2.5 py-1 shadow-md">
          <CustomTooltip label="Align Left">
            <button
              type="button"
              onClick={() => updateAttributes({ align: 'left' })}
              className={`squircle-sm p-1.5 transition ${
                align === 'left'
                  ? 'bg-[#D98A0F] text-white'
                  : 'text-[#57534E] hover:bg-[#EFE8D5]'
              }`}
            >
              <AlignLeft className="h-3.5 w-3.5" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Align Center">
            <button
              type="button"
              onClick={() => updateAttributes({ align: 'center' })}
              className={`squircle-sm p-1.5 transition ${
                align === 'center'
                  ? 'bg-[#D98A0F] text-white'
                  : 'text-[#57534E] hover:bg-[#EFE8D5]'
              }`}
            >
              <AlignCenter className="h-3.5 w-3.5" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Align Right">
            <button
              type="button"
              onClick={() => updateAttributes({ align: 'right' })}
              className={`squircle-sm p-1.5 transition ${
                align === 'right'
                  ? 'bg-[#D98A0F] text-white'
                  : 'text-[#57534E] hover:bg-[#EFE8D5]'
              }`}
            >
              <AlignRight className="h-3.5 w-3.5" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Vertical List (Stack)">
            <button
              type="button"
              onClick={() => updateAttributes({ align: 'stack' })}
              className={`squircle-sm p-1.5 transition ${
                align === 'stack'
                  ? 'bg-[#D98A0F] text-white'
                  : 'text-[#57534E] hover:bg-[#EFE8D5]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </CustomTooltip>

          <span className="mx-1 h-4 w-px bg-[#DFD6BF]" />

          <CustomTooltip label="Add Row Break Below">
            <button
              type="button"
              onClick={addBreak}
              className="squircle-sm flex items-center gap-1 whitespace-nowrap px-2.5 py-1 text-xs font-semibold text-[#90620A] transition hover:bg-[#FEF3C7]"
            >
              <CornerDownLeft className="h-3.5 w-3.5 text-[#D98A0F]" />
              Row Break
            </button>
          </CustomTooltip>
        </div>
      </div>

      {/* Shield Rows Container */}
      <div
        className={`squircle space-y-2 px-2.5 py-2 transition ${
          selected || editingDraft
            ? 'bg-[#FAF5E8] ring-1 ring-[#D98A0F]/45'
            : 'hover:bg-[#FAF5E8]/70'
        }`}
      >
        {align === 'stack' ? (
          <div className="flex flex-col items-start gap-2 pl-2">
            {items.map((item, flatIdx) => {
              if (item.kind === 'break') return null;
              return (
                <div
                  key={item.id}
                  draggable
                  onDragStart={(e) => {
                    e.stopPropagation();
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', item.id);
                    setDraggedId(item.id);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setHoverTargetId(item.id);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const srcId = draggedId || e.dataTransfer.getData('text/plain');
                    if (srcId) moveShieldBeforeTarget(srcId, item.id);
                    setDraggedId(null);
                    setHoverTargetId(null);
                  }}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setHoverTargetId(null);
                  }}
                  className={`group/badge relative flex cursor-grab items-center gap-2 rounded-lg px-1 py-0.5 active:cursor-grabbing ${
                    hoverTargetId === item.id && draggedId !== item.id
                      ? 'ring-2 ring-[#D98A0F]'
                      : ''
                  }`}
                >
                  <span className="text-sm font-bold text-[#B4690E]">•</span>
                  <img
                    src={buildShieldImageUrl(item)}
                    alt={item.title}
                    className="max-h-8 select-none"
                    draggable={false}
                  />
                  <div className="hidden items-center gap-0.5 rounded-full border border-[#DFD6BF] bg-[#FCF9F0] px-1.5 py-0.5 shadow-xs group-hover/badge:flex">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingDraft({ ...item });
                      }}
                      className="rounded-full p-0.5 text-[#B4690E] hover:bg-[#FEF3C7]"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveShieldStep(flatIdx, -1);
                      }}
                      disabled={flatIdx === 0}
                      className="rounded-full p-0.5 text-[#57534E] hover:bg-[#EFE8D5] disabled:opacity-30"
                    >
                      <ChevronLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveShieldStep(flatIdx, 1);
                      }}
                      disabled={flatIdx === items.length - 1}
                      className="rounded-full p-0.5 text-[#57534E] hover:bg-[#EFE8D5] disabled:opacity-30"
                    >
                      <ChevronRight className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeSingleShield(item.id);
                      }}
                      className="rounded-full p-0.5 text-[#DC2626] hover:bg-[#FEF2F2]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          buckets.map((bucket) => (
            <div key={bucket.rowIndex}>
              {bucket.breakItemId && (
                <div className="my-1.5 flex items-center gap-2">
                  <span className="h-px flex-1 border-t border-dashed border-[#D6CFC2]" />
                  <button
                    type="button"
                    onClick={() => removeSingleShield(bucket.breakItemId!)}
                    className="rounded-full bg-[#F3EDE0] px-2 py-0.5 text-[11px] font-semibold text-[#78716C] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                  >
                    row break ×
                  </button>
                  <span className="h-px flex-1 border-t border-dashed border-[#D6CFC2]" />
                </div>
              )}

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDropTargetRow(bucket.rowIndex);
                }}
                onDragLeave={() => setDropTargetRow(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const srcId = draggedId || e.dataTransfer.getData('text/plain');
                  if (srcId) {
                    moveShieldToRow(srcId, bucket.rowIndex);
                  }
                  setDraggedId(null);
                  setHoverTargetId(null);
                  setDropTargetRow(null);
                }}
                className={`flex min-h-[44px] flex-wrap items-center gap-2 rounded-lg px-2 py-1.5 transition ${justifyCls} ${
                  dropTargetRow === bucket.rowIndex
                    ? 'bg-[#FEF3C7]/70 ring-1 ring-dashed ring-[#D98A0F]'
                    : bucket.items.length === 0
                      ? 'border border-dashed border-[#D6CFC2] bg-[#FCF9F0]/60'
                      : ''
                }`}
              >
                {bucket.items.length === 0 ? (
                  <span className="text-xs font-medium text-[#A8A29E]">
                    Drag any shield here to place on this line
                  </span>
                ) : (
                  bucket.items.map(({ item, flatIndex }) => (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={(e) => {
                        e.stopPropagation();
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', item.id);
                        setDraggedId(item.id);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setHoverTargetId(item.id);
                        setDropTargetRow(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const srcId = draggedId || e.dataTransfer.getData('text/plain');
                        if (srcId) {
                          moveShieldBeforeTarget(srcId, item.id);
                        }
                        setDraggedId(null);
                        setHoverTargetId(null);
                        setDropTargetRow(null);
                      }}
                      onDragEnd={() => {
                        setDraggedId(null);
                        setHoverTargetId(null);
                        setDropTargetRow(null);
                      }}
                      className={`group/badge relative inline-flex cursor-grab items-center rounded-md transition active:cursor-grabbing ${
                        hoverTargetId === item.id && draggedId !== item.id
                          ? 'ring-2 ring-[#D98A0F] ring-offset-2'
                          : ''
                      } ${draggedId === item.id ? 'opacity-45' : ''}`}
                    >
                      <img
                        src={buildShieldImageUrl(item)}
                        alt={item.title}
                        className="max-h-8 select-none"
                        draggable={false}
                      />

                      {/* Hover Quick Controls: Edit / Back / Forward / Remove */}
                      <div className="absolute -right-1.5 -top-3 hidden items-center gap-0.5 rounded-full border border-[#DFD6BF] bg-[#FCF9F0] px-1.5 py-0.5 shadow-sm group-hover/badge:flex">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingDraft({ ...item });
                          }}
                          title="Edit shield"
                          className="rounded-full p-0.5 text-[#B4690E] hover:bg-[#FEF3C7]"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveShieldStep(flatIndex, -1);
                          }}
                          disabled={flatIndex === 0}
                          className="rounded-full p-0.5 text-[#57534E] hover:bg-[#EFE8D5] disabled:opacity-30"
                        >
                          <ChevronLeft className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveShieldStep(flatIndex, 1);
                          }}
                          disabled={flatIndex === items.length - 1}
                          className="rounded-full p-0.5 text-[#57534E] hover:bg-[#EFE8D5] disabled:opacity-30"
                        >
                          <ChevronRight className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeSingleShield(item.id);
                          }}
                          className="rounded-full p-0.5 text-[#DC2626] hover:bg-[#FEF2F2]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))
        )}

        {/* Inline Edit Shield Panel */}
        {editingDraft && (
          <form
            onSubmit={handleSaveEdit}
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            onPaste={(e) => e.stopPropagation()}
            className="squircle mt-3 space-y-3 border border-[#D98A0F]/45 bg-[#FCF9F0] p-4 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-[#90620A]">Edit Shield</span>
                <img
                  src={buildShieldImageUrl(editingDraft)}
                  alt="Preview"
                  className="max-h-7"
                />
              </div>
              <button
                type="button"
                onClick={() => setEditingDraft(null)}
                className="text-xs font-semibold text-[#78716C] hover:text-[#1C1917]"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {editingDraft.kind === 'static' ? (
                <>
                  <input
                    type="text"
                    value={editingDraft.label}
                    onChange={(e) =>
                      setEditingDraft({ ...editingDraft, label: e.target.value })
                    }
                    placeholder="Label"
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={editingDraft.message}
                    onChange={(e) =>
                      setEditingDraft({ ...editingDraft, message: e.target.value })
                    }
                    placeholder="Message"
                    className={inputCls}
                  />
                </>
              ) : (
                <>
                  <input
                    type="text"
                    value={editingDraft.dynamicTarget || ''}
                    onChange={(e) =>
                      setEditingDraft({ ...editingDraft, dynamicTarget: e.target.value })
                    }
                    placeholder="owner/repo or username"
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={editingDraft.customLabel || ''}
                    onChange={(e) =>
                      setEditingDraft({ ...editingDraft, customLabel: e.target.value })
                    }
                    placeholder="Custom label"
                    className={inputCls}
                  />
                </>
              )}

              <CustomColorPicker
                compact
                value={editingDraft.color || 'd98a0f'}
                onChange={(hex) => setEditingDraft({ ...editingDraft, color: hex })}
              />

              <CustomSelect
                compact
                value={editingDraft.style}
                options={STYLE_OPTIONS}
                onChange={(v) =>
                  setEditingDraft({ ...editingDraft, style: v as ShieldStyle })
                }
              />

              {!editingDraft.directImageUrl && (
                <div className="sm:col-span-2">
                  <SimpleIconPicker
                    value={editingDraft.logo || ''}
                    onChange={(slug) => setEditingDraft({ ...editingDraft, logo: slug })}
                    onLucideLoaded={() => setLucideTick((t) => t + 1)}
                  />
                </div>
              )}

              <input
                type="url"
                value={editingDraft.linkUrl || ''}
                onChange={(e) =>
                  setEditingDraft({ ...editingDraft, linkUrl: e.target.value })
                }
                placeholder="Click link URL (optional)"
                className={`${inputCls} sm:col-span-2`}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingDraft(null)}
                className="squircle-sm border border-[#DDD4C0] bg-white px-3.5 py-1.5 text-sm font-semibold text-[#57534E] hover:bg-[#F5EFE0]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="squircle-sm border border-[#7A5006] border-b-[3px] bg-gradient-to-b from-[#F6A612] to-[#A86F0B] px-4 py-1.5 text-sm font-bold text-white"
              >
                Save Shield
              </button>
            </div>
          </form>
        )}
      </div>
    </NodeViewWrapper>
  );
};

export const ShieldRowExtension = Node.create({
  name: 'shieldRow',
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
      align: {
        default: 'center',
        parseHTML: (el) => el.getAttribute('data-align') || 'center',
      },
      format: {
        default: 'markdown',
        parseHTML: (el) => el.getAttribute('data-format') || 'markdown',
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="shield-row"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'shield-row',
        'data-align': HTMLAttributes.align || 'center',
        'data-format': HTMLAttributes.format || 'markdown',
        'data-items': JSON.stringify(HTMLAttributes.items || []),
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ShieldRowNodeView, {
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement | null;
        if (!target) return false;
        return Boolean(
          target.closest('button, input, textarea, select, form, [draggable="true"]')
        );
      },
      ignoreMutation: () => true,
    });
  },
});
