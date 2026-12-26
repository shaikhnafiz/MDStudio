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
  X,
} from 'lucide-react';
import { Alignment, ShieldItem } from '../types/studio';
import { buildShieldImageUrl, createUid } from '../utils/shieldUrl';
import { CustomTooltip } from '../components/ui/CustomTooltip';

interface RowBucket {
  rowIndex: number;
  breakItemId: string | null;
  items: { item: ShieldItem; flatIndex: number }[];
}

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
  const [dragFlatIdx, setDragFlatIdx] = useState<number | null>(null);
  const [dropTargetRow, setDropTargetRow] = useState<number | null>(null);

  const buckets = groupIntoRowBuckets(items);

  const commitItems = (next: ShieldItem[]) => {
    if (next.filter((i) => i.kind !== 'break').length === 0) {
      deleteNode();
    } else {
      updateAttributes({ items: next });
    }
  };

  const removeSingleShield = (id: string) => {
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

  const moveShieldToRow = (sourceFlatIndex: number, targetRowIndex: number) => {
    if (sourceFlatIndex < 0 || sourceFlatIndex >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(sourceFlatIndex, 1);

    // Recompute break positions after removal
    const breakIndices: number[] = [];
    next.forEach((it, idx) => {
      if (it.kind === 'break') breakIndices.push(idx);
    });

    if (targetRowIndex === 0) {
      const firstBreak = breakIndices[0];
      const insertAt = firstBreak !== undefined ? firstBreak : next.length;
      next.splice(insertAt, 0, moved);
    } else {
      const breakIdx = breakIndices[targetRowIndex - 1];
      const nextBreakIdx = breakIndices[targetRowIndex];
      const insertAt =
        nextBreakIdx !== undefined
          ? nextBreakIdx
          : breakIdx !== undefined
            ? next.length
            : next.length;
      next.splice(insertAt, 0, moved);
    }

    commitItems(next);
  };

  const handleReorderOverBadge = (targetFlatIdx: number) => {
    if (dragFlatIdx === null || dragFlatIdx === targetFlatIdx) return;
    const next = [...items];
    const [moved] = next.splice(dragFlatIdx, 1);
    next.splice(targetFlatIdx, 0, moved);
    setDragFlatIdx(targetFlatIdx);
    updateAttributes({ items: next });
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

  const justifyCls =
    align === 'center'
      ? 'justify-center'
      : align === 'right'
        ? 'justify-end'
        : 'justify-start';

  return (
    <NodeViewWrapper className="group relative my-3">
      {/* Zero-Gap Absolute Floating Pill Bar */}
      <div
        className={`absolute -top-9 left-1/2 z-30 -translate-x-1/2 transition-opacity ${
          selected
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
        className={`squircle space-y-2 px-2.5 py-1.5 transition ${
          selected ? 'bg-[#FAF5E8] ring-1 ring-[#D98A0F]/45' : 'hover:bg-[#FAF5E8]/70'
        }`}
      >
        {align === 'stack' ? (
          /* Vertical List Mode */
          <div className="flex flex-col items-start gap-2 pl-2">
            {items.map((item, flatIdx) => {
              if (item.kind === 'break') return null;
              return (
                <div
                  key={item.id}
                  draggable
                  onDragStart={(e) => {
                    e.stopPropagation();
                    setDragFlatIdx(flatIdx);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleReorderOverBadge(flatIdx);
                  }}
                  onDragEnd={() => setDragFlatIdx(null)}
                  className="group/badge relative flex cursor-grab items-center gap-2 active:cursor-grabbing"
                >
                  <span className="text-sm font-bold text-[#65A30D]">•</span>
                  <img
                    src={buildShieldImageUrl(item)}
                    alt={item.title}
                    className="max-h-8 select-none"
                    draggable={false}
                  />
                  <div className="hidden items-center gap-0.5 rounded-full border border-[#DFD6BF] bg-[#FCF9F0] px-1 py-0.5 shadow-xs group-hover/badge:flex">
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
          /* Row-by-Row Horizontal Mode with Cross-Row Drag & Drop */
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
                  if (dragFlatIdx !== null) {
                    moveShieldToRow(dragFlatIdx, bucket.rowIndex);
                  }
                  setDragFlatIdx(null);
                  setDropTargetRow(null);
                }}
                className={`flex min-h-[42px] flex-wrap items-center gap-2 rounded-lg px-2 py-1 transition ${justifyCls} ${
                  dropTargetRow === bucket.rowIndex
                    ? 'bg-[#ECFCCB]/60 ring-1 ring-dashed ring-[#65A30D]'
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
                        setDragFlatIdx(flatIndex);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleReorderOverBadge(flatIndex);
                      }}
                      onDragEnd={() => {
                        setDragFlatIdx(null);
                        setDropTargetRow(null);
                      }}
                      className="group/badge relative inline-flex cursor-grab items-center active:cursor-grabbing"
                    >
                      <img
                        src={buildShieldImageUrl(item)}
                        alt={item.title}
                        className="max-h-8 select-none"
                        draggable={false}
                      />

                      {/* Hover Quick Controls: Move Back / Forward / Remove Cross */}
                      <div className="absolute -right-1.5 -top-2.5 hidden items-center gap-0.5 rounded-full border border-[#DFD6BF] bg-[#FCF9F0] px-1 py-0.5 shadow-sm group-hover/badge:flex">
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
      </div>
    </NodeViewWrapper>
  );
};

export const ShieldRowExtension = Node.create({
  name: 'shieldRow',
  group: 'block',
  atom: true,
  draggable: true,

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
        return Boolean(target.closest('button, input, [draggable="true"]'));
      },
    });
  },
});
