import React, { useEffect, useState } from 'react';
import { Editor, mergeAttributes, Node } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet, EditorView } from '@tiptap/pm/view';
import { NodeViewProps, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronLeft,
  ChevronRight,
  CornerDownLeft,
  GripVertical,
  List,
  Pencil,
  Plus,
  X,
} from 'lucide-react';
import { CustomColorPicker } from '../components/ui/CustomColorPicker';
import { CustomSelect, SelectOption } from '../components/ui/CustomSelect';
import { CustomTooltip } from '../components/ui/CustomTooltip';
import { SimpleIconPicker } from '../components/ui/SimpleIconPicker';
import { Alignment, AutoStackMeta, ShieldItem, ShieldStyle } from '../types/studio';

export interface EditAutoStackPayload {
  pos: number;
  items: ShieldItem[];
  autoStackMeta: AutoStackMeta;
}

export interface ShieldRowOptions {
  onEditAutoStack?: (payload: EditAutoStackPayload) => void;
}
import {
  computeEdgeAutoScrollDelta,
  findScrollableContainer,
  normalizeWheelDeltaY,
  scrollContainerBy,
} from '../utils/dragScroll';
import { buildShieldImageUrl, createUid } from '../utils/shieldUrl';

type ActiveShieldDrag =
  | { kind: 'single'; sourcePos: number; item: ShieldItem }
  | { kind: 'section'; sourcePos: number; items: ShieldItem[] };

type ShieldHoverState =
  | { kind: 'shield-row'; targetPos: number; placement: DropPlacement }
  | { kind: 'document'; insertPos: number | null }
  | null;

const shieldDropPluginKey = new PluginKey<number | null>('shieldDocumentDrop');

let activeShieldDrag: ActiveShieldDrag | null = null;
let activeShieldHover: ShieldHoverState = null;
let activeShieldPointer: { x: number; y: number } | null = null;
let activeShieldCleanup: (() => void) | null = null;
const dragListeners = new Set<() => void>();

function notifyDragListeners() {
  dragListeners.forEach((fn) => fn());
}

function clearEditorDropIndicator(editor: Editor) {
  const current = shieldDropPluginKey.getState(editor.state);
  if (current !== null && current !== undefined) {
    editor.view.dispatch(editor.state.tr.setMeta(shieldDropPluginKey, null));
  }
}

function setEditorDropIndicator(editor: Editor, insertPos: number | null) {
  const current = shieldDropPluginKey.getState(editor.state);
  if (current !== insertPos) {
    editor.view.dispatch(editor.state.tr.setMeta(shieldDropPluginKey, insertPos));
  }
}

function normalizeShieldItems(items: ShieldItem[]): ShieldItem[] {
  const cleaned: ShieldItem[] = [];
  for (const it of items) {
    if (it.kind === 'break') {
      if (cleaned.length > 0 && cleaned[cleaned.length - 1].kind !== 'break') {
        cleaned.push(it);
      }
    } else {
      cleaned.push(it);
    }
  }
  while (cleaned.length > 0 && cleaned[cleaned.length - 1].kind === 'break') {
    cleaned.pop();
  }
  return cleaned;
}

type DropPlacement =
  | { type: 'badge'; targetId: string; after?: boolean }
  | { type: 'row'; rowIndex: number }
  | { type: 'new-row' };

function insertShieldsWithPlacement(
  targetItems: ShieldItem[],
  incoming: ShieldItem[],
  placement: DropPlacement
): ShieldItem[] {
  const next = [...targetItems];
  const cleanIncoming = normalizeShieldItems(incoming);
  if (cleanIncoming.length === 0) return normalizeShieldItems(next);

  if (placement.type === 'new-row') {
    if (next.length > 0 && next[next.length - 1].kind !== 'break') {
      next.push({
        id: createUid('brk'),
        kind: 'break',
        title: 'Row Break',
        label: '',
        message: '',
        color: '',
        style: 'for-the-badge',
      });
    }
    next.push(...cleanIncoming);
    return normalizeShieldItems(next);
  }

  if (placement.type === 'badge') {
    const idx = next.findIndex((i) => i.id === placement.targetId);
    if (idx === -1) {
      next.push(...cleanIncoming);
    } else {
      next.splice(placement.after ? idx + 1 : idx, 0, ...cleanIncoming);
    }
    return normalizeShieldItems(next);
  }

  const breakIndices: number[] = [];
  next.forEach((it, idx) => {
    if (it.kind === 'break') breakIndices.push(idx);
  });
  const nextBreakIdx = breakIndices[placement.rowIndex];
  const insertAt = nextBreakIdx !== undefined ? nextBreakIdx : next.length;
  next.splice(insertAt, 0, ...cleanIncoming);
  return normalizeShieldItems(next);
}

function makeUniqueIds(incoming: ShieldItem[], existing: ShieldItem[]): ShieldItem[] {
  const used = new Set(existing.map((i) => i.id));
  return incoming.map((it) => {
    if (!used.has(it.id)) {
      used.add(it.id);
      return it;
    }
    const newId = createUid(it.kind === 'break' ? 'brk' : 'sh');
    used.add(newId);
    return { ...it, id: newId };
  });
}

function executeShieldDrop(
  editor: Editor,
  drag: ActiveShieldDrag,
  targetPos: number,
  placement: DropPlacement
) {
  const { state } = editor;
  const sourceNode = state.doc.nodeAt(drag.sourcePos);
  const targetNode = state.doc.nodeAt(targetPos);
  if (
    !sourceNode ||
    !targetNode ||
    sourceNode.type.name !== 'shieldRow' ||
    targetNode.type.name !== 'shieldRow'
  ) {
    return;
  }

  if (drag.kind === 'section') {
    if (drag.sourcePos === targetPos) return;
    const targetItems = [...((targetNode.attrs.items as ShieldItem[]) || [])];
    const safeIncoming = makeUniqueIds(drag.items, targetItems);
    const nextTargetItems = insertShieldsWithPlacement(targetItems, safeIncoming, placement);

    const tr = state.tr;
    if (drag.sourcePos > targetPos) {
      tr.delete(drag.sourcePos, drag.sourcePos + sourceNode.nodeSize);
      tr.setNodeMarkup(targetPos, undefined, {
        ...targetNode.attrs,
        items: nextTargetItems,
      });
    } else {
      tr.setNodeMarkup(targetPos, undefined, {
        ...targetNode.attrs,
        items: nextTargetItems,
      });
      tr.delete(drag.sourcePos, drag.sourcePos + sourceNode.nodeSize);
    }
    editor.view.dispatch(tr);
    return;
  }

  // Single shield drop on same ShieldRow
  if (drag.sourcePos === targetPos) {
    const sourceItems = [...((sourceNode.attrs.items as ShieldItem[]) || [])];
    const srcIdx = sourceItems.findIndex((i) => i.id === drag.item.id);
    if (srcIdx === -1) return;

    if (placement.type === 'badge' && placement.targetId === drag.item.id) return;

    const [moved] = sourceItems.splice(srcIdx, 1);
    let adjustedPlacement = placement;
    if (placement.type === 'badge') {
      const targetBefore = sourceItems.findIndex((i) => i.id === placement.targetId);
      if (targetBefore !== -1 && placement.after === undefined) {
        adjustedPlacement = {
          type: 'badge',
          targetId: placement.targetId,
          after: srcIdx <= targetBefore,
        };
      }
    }
    const nextItems = insertShieldsWithPlacement(sourceItems, [moved], adjustedPlacement);
    const tr = state.tr.setNodeMarkup(targetPos, undefined, {
      ...targetNode.attrs,
      items: nextItems,
    });
    editor.view.dispatch(tr);
    return;
  }

  // Single shield cross-ShieldRow move
  const sourceItems = [...((sourceNode.attrs.items as ShieldItem[]) || [])];
  const nextSourceItems = normalizeShieldItems(
    sourceItems.filter((i) => i.id !== drag.item.id)
  );
  const targetItems = [...((targetNode.attrs.items as ShieldItem[]) || [])];
  const [safeItem] = makeUniqueIds([drag.item], targetItems);
  const nextTargetItems = insertShieldsWithPlacement(targetItems, [safeItem], placement);

  const tr = state.tr;
  const applySource = () => {
    if (nextSourceItems.filter((i) => i.kind !== 'break').length === 0) {
      tr.delete(drag.sourcePos, drag.sourcePos + sourceNode.nodeSize);
    } else {
      tr.setNodeMarkup(drag.sourcePos, undefined, {
        ...sourceNode.attrs,
        items: nextSourceItems,
      });
    }
  };
  const applyTarget = () => {
    tr.setNodeMarkup(targetPos, undefined, {
      ...targetNode.attrs,
      items: nextTargetItems,
    });
  };

  if (drag.sourcePos > targetPos) {
    applySource();
    applyTarget();
  } else {
    applyTarget();
    applySource();
  }

  editor.view.dispatch(tr);
}

function resolveDocumentDropPos(
  view: EditorView,
  clientY: number,
  drag: ActiveShieldDrag
): number | null {
  const { doc } = view.state;
  let insertPos = doc.content.size;

  let decided = false;
  doc.forEach((child, offset) => {
    if (decided) return;
    const dom = view.nodeDOM(offset);
    if (dom instanceof HTMLElement) {
      const rect = dom.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      if (clientY < midY) {
        insertPos = offset;
        decided = true;
      } else {
        insertPos = offset + child.nodeSize;
      }
    }
  });

  if (drag.kind === 'section') {
    const sourceNode = doc.nodeAt(drag.sourcePos);
    if (
      sourceNode &&
      (insertPos === drag.sourcePos || insertPos === drag.sourcePos + sourceNode.nodeSize)
    ) {
      return null;
    }
  }

  return insertPos;
}

function executeDocumentDrop(
  view: EditorView,
  drag: ActiveShieldDrag,
  insertPos: number
) {
  const { state } = view;
  const sourceNode = state.doc.nodeAt(drag.sourcePos);
  if (!sourceNode || sourceNode.type.name !== 'shieldRow') return;

  const shieldRowType = state.schema.nodes.shieldRow;
  if (!shieldRowType) return;

  if (drag.kind === 'section') {
    if (
      insertPos === drag.sourcePos ||
      insertPos === drag.sourcePos + sourceNode.nodeSize
    ) {
      return;
    }
    const clonedNode = shieldRowType.create({ ...sourceNode.attrs });
    const tr = state.tr;
    if (drag.sourcePos > insertPos) {
      tr.delete(drag.sourcePos, drag.sourcePos + sourceNode.nodeSize);
      tr.insert(insertPos, clonedNode);
    } else {
      tr.insert(insertPos, clonedNode);
      tr.delete(drag.sourcePos, drag.sourcePos + sourceNode.nodeSize);
    }
    view.dispatch(tr);
    return;
  }

  // Single shield dropped elsewhere in document -> extract into new ShieldRow at insertPos
  const sourceItems = [...((sourceNode.attrs.items as ShieldItem[]) || [])];
  const nextSourceItems = normalizeShieldItems(
    sourceItems.filter((i) => i.id !== drag.item.id)
  );
  const newSectionNode = shieldRowType.create({
    items: [drag.item],
    align: sourceNode.attrs.align || 'center',
    format: sourceNode.attrs.format || 'markdown',
  });

  const clampedPos =
    insertPos > drag.sourcePos && insertPos < drag.sourcePos + sourceNode.nodeSize
      ? drag.sourcePos + sourceNode.nodeSize
      : insertPos;

  const tr = state.tr;
  const applySource = () => {
    if (nextSourceItems.filter((i) => i.kind !== 'break').length === 0) {
      tr.delete(drag.sourcePos, drag.sourcePos + sourceNode.nodeSize);
    } else {
      tr.setNodeMarkup(drag.sourcePos, undefined, {
        ...sourceNode.attrs,
        items: nextSourceItems,
      });
    }
  };

  if (clampedPos >= drag.sourcePos + sourceNode.nodeSize) {
    tr.insert(clampedPos, newSectionNode);
    applySource();
  } else {
    applySource();
    tr.insert(clampedPos, newSectionNode);
  }
  view.dispatch(tr);
}

function startShieldPointerDrag(
  editor: Editor,
  payload: ActiveShieldDrag,
  e: React.PointerEvent,
  originEl: HTMLElement | null
) {
  if (e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();

  activeShieldCleanup?.();

  const startX = e.clientX;
  const startY = e.clientY;
  let lastX = startX;
  let lastY = startY;
  let isActive = false;
  let hasLeftStartBand = false;
  let rafId: number | null = null;

  const scrollContainer = findScrollableContainer(
    originEl || (editor.view.dom as HTMLElement)
  );
  const prevUserSelect = document.body.style.userSelect;
  const prevCursor = document.body.style.cursor;

  const updateTargetAtPoint = (clientX: number, clientY: number) => {
    const el = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
    const dropzoneEl = el?.closest(
      '[data-shield-dropzone="true"]'
    ) as HTMLElement | null;

    if (dropzoneEl) {
      const rawPos = dropzoneEl.getAttribute('data-shield-row-pos');
      const targetPos = rawPos !== null ? Number(rawPos) : NaN;
      if (!Number.isNaN(targetPos)) {
        if (payload.kind === 'section' && targetPos === payload.sourcePos) {
          activeShieldHover = null;
          clearEditorDropIndicator(editor);
          notifyDragListeners();
          return;
        }

        let placement: DropPlacement = { type: 'row', rowIndex: 0 };
        const newRowEl = el?.closest('[data-shield-new-row="true"]');
        const stackEl =
          (el?.closest('[data-shield-stack="true"]') as HTMLElement | null) ||
          (dropzoneEl.querySelector('[data-shield-stack="true"]') as HTMLElement | null);
        const badgeEl = el?.closest('[data-shield-badge-id]') as HTMLElement | null;
        let rowEl = el?.closest('[data-shield-row-index]') as HTMLElement | null;

        if (newRowEl) {
          placement = { type: 'new-row' };
        } else if (stackEl) {
          const stackBadges = Array.from(
            stackEl.querySelectorAll<HTMLElement>('[data-shield-badge-id]')
          );
          if (stackBadges.length > 0) {
            let bestEl = badgeEl;
            let bestDist = Infinity;
            if (!bestEl) {
              for (const b of stackBadges) {
                const r = b.getBoundingClientRect();
                const cy = r.top + r.height / 2;
                const dist = Math.abs(clientY - cy);
                if (dist < bestDist) {
                  bestDist = dist;
                  bestEl = b;
                }
              }
            }
            if (bestEl) {
              const rect = bestEl.getBoundingClientRect();
              const badgeId = bestEl.getAttribute('data-shield-badge-id')!;
              placement = {
                type: 'badge',
                targetId: badgeId,
                after: clientY >= rect.top + rect.height / 2,
              };
            }
          } else {
            placement = { type: 'new-row' };
          }
        } else {
          if (!rowEl) {
            const rows = Array.from(
              dropzoneEl.querySelectorAll<HTMLElement>('[data-shield-row-index]')
            );
            let bestRowDist = Infinity;
            for (const rEl of rows) {
              const r = rEl.getBoundingClientRect();
              const dist =
                clientY < r.top
                  ? r.top - clientY
                  : clientY > r.bottom
                    ? clientY - r.bottom
                    : 0;
              if (dist < bestRowDist) {
                bestRowDist = dist;
                rowEl = rEl;
              }
            }
          }

          if (rowEl) {
            const rowIndex = Number(
              rowEl.getAttribute('data-shield-row-index') || '0'
            );
            const rowBadges = Array.from(
              rowEl.querySelectorAll<HTMLElement>('[data-shield-badge-id]')
            ).map((b) => ({
              el: b,
              id: b.getAttribute('data-shield-badge-id')!,
              rect: b.getBoundingClientRect(),
            }));

            if (rowBadges.length === 0) {
              placement = { type: 'row', rowIndex };
            } else if (badgeEl && rowEl.contains(badgeEl)) {
              const rect = badgeEl.getBoundingClientRect();
              const badgeId = badgeEl.getAttribute('data-shield-badge-id')!;
              placement = {
                type: 'badge',
                targetId: badgeId,
                after: clientX >= rect.left + rect.width / 2,
              };
            } else {
              // Gap-aware nearest badge on the closest visual line in this wrapped row
              let minDy = Infinity;
              for (const b of rowBadges) {
                const dy = Math.abs(clientY - (b.rect.top + b.rect.height / 2));
                if (dy < minDy) minDy = dy;
              }
              const sameLine = rowBadges.filter(
                (b) =>
                  Math.abs(clientY - (b.rect.top + b.rect.height / 2)) <=
                  minDy + 12
              );
              let best = sameLine[0];
              let bestDx = Infinity;
              for (const b of sameLine) {
                const dx =
                  clientX < b.rect.left
                    ? b.rect.left - clientX
                    : clientX > b.rect.right
                      ? clientX - b.rect.right
                      : 0;
                if (dx < bestDx) {
                  bestDx = dx;
                  best = b;
                }
              }
              placement = {
                type: 'badge',
                targetId: best.id,
                after: clientX >= best.rect.left + best.rect.width / 2,
              };
            }
          }
        }

        activeShieldHover = { kind: 'shield-row', targetPos, placement };
        clearEditorDropIndicator(editor);
        notifyDragListeners();
        return;
      }
    }

    const insertPos = resolveDocumentDropPos(editor.view, clientY, payload);
    activeShieldHover = { kind: 'document', insertPos };
    setEditorDropIndicator(editor, insertPos);
    notifyDragListeners();
  };

  const tickAutoScroll = () => {
    if (!isActive) return;
    const edgeDelta = computeEdgeAutoScrollDelta(lastY, startY, hasLeftStartBand);
    if (edgeDelta !== 0) {
      hasLeftStartBand = true;
      scrollContainerBy(scrollContainer, edgeDelta);
      updateTargetAtPoint(lastX, lastY);
    }
    rafId = requestAnimationFrame(tickAutoScroll);
  };

  const activate = () => {
    if (isActive) return;
    isActive = true;
    activeShieldDrag = payload;
    activeShieldPointer = { x: lastX, y: lastY };
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'grabbing';
    updateTargetAtPoint(lastX, lastY);
    rafId = requestAnimationFrame(tickAutoScroll);
  };

  const cleanup = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    window.removeEventListener('pointermove', onPointerMove, true);
    window.removeEventListener('pointerup', onPointerUp, true);
    window.removeEventListener('pointercancel', onCancel, true);
    window.removeEventListener('wheel', onWheel, true);
    window.removeEventListener('scroll', onScroll, true);
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('blur', onWindowBlur);
    document.body.style.userSelect = prevUserSelect;
    document.body.style.cursor = prevCursor;
    activeShieldDrag = null;
    activeShieldHover = null;
    activeShieldPointer = null;
    activeShieldCleanup = null;
    clearEditorDropIndicator(editor);
    notifyDragListeners();
  };

  const onPointerMove = (ev: PointerEvent) => {
    lastX = ev.clientX;
    lastY = ev.clientY;
    if (Math.abs(lastY - startY) > 12) {
      hasLeftStartBand = true;
    }
    if (!isActive) {
      if (Math.hypot(lastX - startX, lastY - startY) >= 4) {
        activate();
      }
      return;
    }
    activeShieldPointer = { x: lastX, y: lastY };
    updateTargetAtPoint(lastX, lastY);
  };

  const onWheel = (ev: WheelEvent) => {
    ev.preventDefault();
    ev.stopPropagation();
    if (!isActive) {
      activate();
    }
    scrollContainerBy(scrollContainer, normalizeWheelDeltaY(ev));
    updateTargetAtPoint(lastX, lastY);
  };

  const onScroll = () => {
    if (isActive) {
      updateTargetAtPoint(lastX, lastY);
    }
  };

  const onPointerUp = () => {
    const finalHover = activeShieldHover;
    const wasActive = isActive;
    cleanup();
    if (!wasActive || !finalHover) return;

    if (finalHover.kind === 'shield-row') {
      executeShieldDrop(editor, payload, finalHover.targetPos, finalHover.placement);
    } else if (finalHover.kind === 'document' && finalHover.insertPos !== null) {
      executeDocumentDrop(editor.view, payload, finalHover.insertPos);
    }
  };

  const onCancel = () => {
    cleanup();
  };

  const onWindowBlur = (ev: FocusEvent) => {
    if (ev.target !== window) return;
    cleanup();
  };

  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      cleanup();
    }
  };

  activeShieldCleanup = cleanup;
  window.addEventListener('pointermove', onPointerMove, true);
  window.addEventListener('pointerup', onPointerUp, true);
  window.addEventListener('pointercancel', onCancel, true);
  window.addEventListener('wheel', onWheel, { passive: false, capture: true });
  window.addEventListener('scroll', onScroll, true);
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('blur', onWindowBlur);
}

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

function resolveAutoStackMeta(
  rawMeta: unknown,
  items: ShieldItem[]
): AutoStackMeta | null {
  if (
    rawMeta &&
    typeof rawMeta === 'object' &&
    typeof (rawMeta as AutoStackMeta).repoFullName === 'string' &&
    (rawMeta as AutoStackMeta).repoFullName.trim()
  ) {
    return rawMeta as AutoStackMeta;
  }
  const ghItem = items.find(
    (it) =>
      it.kind === 'dynamic-github' &&
      typeof it.dynamicTarget === 'string' &&
      it.dynamicTarget.includes('/')
  );
  if (ghItem && ghItem.dynamicTarget) {
    return {
      repoFullName: ghItem.dynamicTarget,
      style: ghItem.style || 'for-the-badge',
      showLanguagePercent: true,
    };
  }
  return null;
}

const ShieldRowNodeView: React.FC<NodeViewProps> = ({
  node,
  updateAttributes,
  deleteNode,
  selected,
  editor,
  getPos,
  extension,
}) => {
  const items = (node.attrs.items as ShieldItem[]) || [];
  const align = (node.attrs.align as Alignment) || 'center';
  const resolvedAutoStackMeta = resolveAutoStackMeta(
    node.attrs.autoStackMeta,
    items
  );

  const [editingDraft, setEditingDraft] = useState<ShieldItem | null>(null);
  const [, setLucideTick] = useState(0);
  const [, setDragTick] = useState(0);

  useEffect(() => {
    const listener = () => setDragTick((t) => t + 1);
    dragListeners.add(listener);
    return () => {
      dragListeners.delete(listener);
    };
  }, []);

  const currentPos = typeof getPos === 'function' ? getPos() : undefined;
  const externalDragActive =
    activeShieldDrag !== null &&
    currentPos !== undefined &&
    activeShieldDrag.sourcePos !== currentPos;
  const anyDragActive = activeShieldDrag !== null;
  const isThisSourceDrag =
    activeShieldDrag !== null &&
    currentPos !== undefined &&
    activeShieldDrag.sourcePos === currentPos;

  const isSectionDragged =
    isThisSourceDrag && activeShieldDrag?.kind === 'section';
  const draggedBadgeId =
    isThisSourceDrag && activeShieldDrag?.kind === 'single'
      ? activeShieldDrag.item.id
      : null;

  const hoveredHere =
    activeShieldHover?.kind === 'shield-row' &&
    currentPos !== undefined &&
    activeShieldHover.targetPos === currentPos
      ? activeShieldHover.placement
      : null;

  const hoverTargetId = hoveredHere?.type === 'badge' ? hoveredHere.targetId : null;
  const dropTargetRow =
    hoveredHere?.type === 'row'
      ? hoveredHere.rowIndex
      : hoveredHere?.type === 'new-row' && align === 'stack'
        ? 0
        : null;
  const dropNewRowActive = hoveredHere?.type === 'new-row';

  const buckets = groupIntoRowBuckets(items);

  const commitItems = (next: ShieldItem[]) => {
    const normalized = normalizeShieldItems(next);
    if (normalized.filter((i) => i.kind !== 'break').length === 0) {
      deleteNode();
    } else {
      updateAttributes({ items: normalized });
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

  const handlePointerStartDrag = (e: React.PointerEvent, item: ShieldItem) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, textarea, select, form')) return;
    if (currentPos === undefined) return;
    startShieldPointerDrag(
      editor,
      { kind: 'single', sourcePos: currentPos, item },
      e,
      e.currentTarget as HTMLElement
    );
  };

  const handlePointerStartSectionDrag = (e: React.PointerEvent) => {
    if (currentPos === undefined) return;
    startShieldPointerDrag(
      editor,
      { kind: 'section', sourcePos: currentPos, items },
      e,
      e.currentTarget as HTMLElement
    );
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
    'squircle-sm w-full border border-[#CFE4D8] bg-white px-3.5 py-2 text-sm text-[#0F1F18] placeholder:text-[#84A393] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#10B981]/20';

  return (
    <NodeViewWrapper
      contentEditable={false}
      onClick={(e: React.MouseEvent) => e.stopPropagation()}
      className="group relative my-4"
    >
      {/* Floating Toolbar */}
      <div
        className={`absolute -top-12 left-1/2 z-30 -translate-x-1/2 transition-opacity ${
          selected || editingDraft
            ? 'pointer-events-auto opacity-100'
            : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100'
        }`}
      >
        <div className="squircle inline-flex items-center gap-1.5 border border-[#CFE4D8] bg-white px-3 py-1.5 shadow-[0_8px_22px_-4px_rgba(6,78,59,0.16)]">
          <CustomTooltip label="Drag All Shields Anywhere (Scroll wheel supported)">
            <div
              data-shield-drag-handle="true"
              onPointerDown={handlePointerStartSectionDrag}
              className="squircle-sm flex cursor-grab items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 text-[13px] font-semibold text-[#2E5240] transition hover:bg-[#ECFDF5] hover:text-[#064E3B] active:cursor-grabbing"
            >
              <GripVertical className="h-[17px] w-[17px] text-[#059669]" />
              Drag All
            </div>
          </CustomTooltip>

          <span className="h-5 w-px bg-[#DCEBE2]" />

          <div className="section-toggle-track inline-flex items-center gap-0.5 rounded-xl p-1">
            <CustomTooltip label="Align Left">
              <button
                type="button"
                aria-label="Align Left"
                onClick={() => updateAttributes({ align: 'left' })}
                className={`section-toggle-btn flex h-8 w-8 items-center justify-center rounded-lg ${
                  align === 'left' ? 'is-active' : ''
                }`}
              >
                <AlignLeft className="h-[18px] w-[18px]" />
              </button>
            </CustomTooltip>

            <CustomTooltip label="Align Center">
              <button
                type="button"
                aria-label="Align Center"
                onClick={() => updateAttributes({ align: 'center' })}
                className={`section-toggle-btn flex h-8 w-8 items-center justify-center rounded-lg ${
                  align === 'center' ? 'is-active' : ''
                }`}
              >
                <AlignCenter className="h-[18px] w-[18px]" />
              </button>
            </CustomTooltip>

            <CustomTooltip label="Align Right">
              <button
                type="button"
                aria-label="Align Right"
                onClick={() => updateAttributes({ align: 'right' })}
                className={`section-toggle-btn flex h-8 w-8 items-center justify-center rounded-lg ${
                  align === 'right' ? 'is-active' : ''
                }`}
              >
                <AlignRight className="h-[18px] w-[18px]" />
              </button>
            </CustomTooltip>

            <CustomTooltip label="Vertical List (Stack)">
              <button
                type="button"
                aria-label="Vertical List (Stack)"
                onClick={() => updateAttributes({ align: 'stack' })}
                className={`section-toggle-btn flex h-8 w-8 items-center justify-center rounded-lg ${
                  align === 'stack' ? 'is-active' : ''
                }`}
              >
                <List className="h-[18px] w-[18px]" />
              </button>
            </CustomTooltip>
          </div>

          <span className="h-5 w-px bg-[#DCEBE2]" />

          <CustomTooltip label="Add Row Break Below">
            <button
              type="button"
              onClick={addBreak}
              className="squircle-sm flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 text-[13px] font-semibold text-[#065F46] transition hover:bg-[#DCFCE7]"
            >
              <CornerDownLeft className="h-[17px] w-[17px] text-[#059669]" />
              Row Break
            </button>
          </CustomTooltip>

          {resolvedAutoStackMeta &&
            (extension.options as ShieldRowOptions).onEditAutoStack && (
              <>
                <span className="h-5 w-px bg-[#DCEBE2]" />
                <CustomTooltip
                  label={`Edit & Sync Auto Stack (${resolvedAutoStackMeta.repoFullName})`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (currentPos === undefined) return;
                      (
                        extension.options as ShieldRowOptions
                      ).onEditAutoStack?.({
                        pos: currentPos,
                        items,
                        autoStackMeta: resolvedAutoStackMeta,
                      });
                    }}
                    className="squircle-sm flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 text-[13px] font-semibold text-[#065F46] transition hover:bg-[#DCFCE7]"
                  >
                    <Pencil className="h-[15px] w-[15px] text-[#059669]" />
                    Edit Stack
                  </button>
                </CustomTooltip>
              </>
            )}
        </div>
      </div>

      {/* Floating Cursor Preview centered under pointer while dragging */}
      {isThisSourceDrag && activeShieldDrag && activeShieldPointer && (
        <div
          style={{
            left: activeShieldPointer.x,
            top: activeShieldPointer.y,
            transform: 'translate(-50%, -50%)',
          }}
          className="pointer-events-none fixed z-50"
        >
          {activeShieldDrag.kind === 'section' ? (
            <div className="flex items-center gap-1.5 rounded-full border border-[#10B981] bg-[#064E3B] px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
              <GripVertical className="h-3.5 w-3.5 text-[#6EE7B7]" />
              <span>
                Shield Section (
                {activeShieldDrag.items.filter((i) => i.kind !== 'break').length})
              </span>
            </div>
          ) : (
            <div className="rounded-md shadow-[0_10px_24px_rgba(6,78,59,0.28)] ring-2 ring-[#10B981]">
              <img
                src={buildShieldImageUrl(activeShieldDrag.item)}
                alt={activeShieldDrag.item.title}
                className="max-h-8 select-none"
                draggable={false}
              />
            </div>
          )}
        </div>
      )}

      {/* Shield Rows Container */}
      <div
        data-shield-dropzone="true"
        data-shield-row-pos={currentPos ?? ''}
        className={`squircle relative space-y-2 p-2.5 transition ${
          selected || editingDraft
            ? 'bg-[#F2FBF6] ring-1 ring-[#10B981]/50'
            : externalDragActive
              ? 'bg-[#ECFDF5]/80 ring-1 ring-dashed ring-[#059669]/60'
              : 'hover:bg-[#F8FCFA]'
        } ${isSectionDragged ? 'opacity-45' : ''}`}
      >
        {align === 'stack' ? (
          <div
            data-shield-stack="true"
            className={`flex flex-col items-start gap-2 rounded-lg py-1 pl-2 transition ${
              dropTargetRow === 0 && externalDragActive
                ? 'bg-[#FEF3C7]/60 ring-1 ring-dashed ring-[#D98A0F]'
                : ''
            }`}
          >
            {items.map((item, flatIdx) => {
              if (item.kind === 'break') return null;
              const isDropHere =
                hoveredHere?.type === 'badge' &&
                hoverTargetId === item.id &&
                draggedBadgeId !== item.id &&
                activeShieldDrag?.kind === 'single';
              return (
                <div
                  key={item.id}
                  data-shield-badge-id={item.id}
                  data-shield-drag-handle="true"
                  onPointerDown={(e) => handlePointerStartDrag(e, item)}
                  className={`group/badge relative flex cursor-grab items-center gap-2 rounded-lg px-1 py-0.5 active:cursor-grabbing ${
                    draggedBadgeId === item.id ? 'opacity-40' : ''
                  }`}
                >
                  {isDropHere && activeShieldDrag?.kind === 'single' && (
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute left-0 right-0 z-20 flex items-center gap-2 ${
                        hoveredHere.after ? '-bottom-2 translate-y-1/2' : '-top-2 -translate-y-1/2'
                      }`}
                    >
                      <span className="h-[3px] flex-1 rounded-full bg-[#059669] shadow-[0_0_0_2px_rgba(255,255,255,0.95)]" />
                      <span className="rounded border border-dashed border-[#059669] bg-[#ECFDF5]/95 p-0.5 shadow-sm">
                        <img
                          src={buildShieldImageUrl(activeShieldDrag.item)}
                          alt=""
                          className="max-h-5 opacity-75 select-none"
                          draggable={false}
                        />
                      </span>
                    </div>
                  )}
                  <span className="text-sm font-bold text-[#B4690E]">•</span>
                  <img
                    src={buildShieldImageUrl(item)}
                    alt={item.title}
                    className="max-h-8 select-none"
                    draggable={false}
                  />
                  <div className="hidden items-center gap-0.5 rounded-full border border-[#CFE4D8] bg-white px-1.5 py-0.5 shadow-xs group-hover/badge:flex">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingDraft({ ...item });
                      }}
                      className="rounded-full p-0.5 text-[#059669] hover:bg-[#ECFDF5]"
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
                      className="rounded-full p-0.5 text-[#3F5B4D] hover:bg-[#ECFDF5] disabled:opacity-30"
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
          <>
            {buckets.map((bucket) => (
              <div key={bucket.rowIndex}>
                {bucket.breakItemId && (
                  <div className="my-1.5 flex items-center gap-2">
                    <span className="h-px flex-1 border-t border-dashed border-[#B7DEC9]" />
                    <button
                      type="button"
                      onClick={() => removeSingleShield(bucket.breakItemId!)}
                      className="rounded-full bg-[#E6F4EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#2E5240] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                    >
                      row break ×
                    </button>
                    <span className="h-px flex-1 border-t border-dashed border-[#B7DEC9]" />
                  </div>
                )}

                <div
                  data-shield-row-index={bucket.rowIndex}
                  className={`flex min-h-[44px] flex-wrap items-center gap-2 rounded-lg px-2 py-1.5 transition ${justifyCls} ${
                    dropTargetRow === bucket.rowIndex
                      ? 'bg-[#DCFCE7] ring-1 ring-dashed ring-[#059669]'
                      : bucket.items.length === 0
                        ? 'border border-dashed border-[#B7DEC9] bg-white/80'
                        : ''
                  }`}
                >
                  {bucket.items.length === 0 ? (
                    dropTargetRow === bucket.rowIndex &&
                    activeShieldDrag?.kind === 'single' ? (
                      <div className="pointer-events-none inline-flex items-center rounded-md border border-dashed border-[#059669] bg-[#ECFDF5] p-0.5 opacity-80">
                        <img
                          src={buildShieldImageUrl(activeShieldDrag.item)}
                          alt=""
                          className="max-h-7 opacity-75 select-none"
                          draggable={false}
                        />
                      </div>
                    ) : (
                      <span className="text-xs font-medium text-[#A8A29E]">
                        Drag any shield here to place on this line
                      </span>
                    )
                  ) : (
                    bucket.items.map(({ item, flatIndex }) => {
                      const isDropHere =
                        hoveredHere?.type === 'badge' &&
                        hoverTargetId === item.id &&
                        draggedBadgeId !== item.id &&
                        activeShieldDrag?.kind === 'single';
                      return (
                        <div
                          key={item.id}
                          data-shield-badge-id={item.id}
                          data-shield-drag-handle="true"
                          onPointerDown={(e) => handlePointerStartDrag(e, item)}
                          className={`group/badge relative inline-flex cursor-grab items-center rounded-md transition active:cursor-grabbing ${
                            draggedBadgeId === item.id ? 'opacity-40' : ''
                          }`}
                        >
                          {isDropHere && activeShieldDrag?.kind === 'single' && (
                            <>
                              <span
                                aria-hidden="true"
                                className={`pointer-events-none absolute top-1/2 z-20 h-9 w-[3px] -translate-y-1/2 rounded-full bg-[#059669] shadow-[0_0_0_2px_rgba(255,255,255,0.95)] ${
                                  hoveredHere.after
                                    ? '-right-1.5 translate-x-1/2'
                                    : '-left-1.5 -translate-x-1/2'
                                }`}
                              />
                              <span
                                aria-hidden="true"
                                className={`pointer-events-none absolute -bottom-7 z-20 -translate-x-1/2 rounded-md border border-dashed border-[#059669] bg-[#ECFDF5]/95 p-0.5 shadow-md ${
                                  hoveredHere.after ? 'left-full' : 'left-0'
                                }`}
                              >
                                <img
                                  src={buildShieldImageUrl(activeShieldDrag.item)}
                                  alt=""
                                  className="max-h-5 opacity-75 select-none"
                                  draggable={false}
                                />
                              </span>
                            </>
                          )}
                          <img
                            src={buildShieldImageUrl(item)}
                            alt={item.title}
                            className="max-h-8 select-none"
                            draggable={false}
                          />

                          {/* Hover Quick Controls: Edit / Back / Forward / Remove */}
                          <div className="absolute -right-1.5 -top-3 hidden items-center gap-0.5 rounded-full border border-[#CFE4D8] bg-white px-1.5 py-0.5 shadow-sm group-hover/badge:flex">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingDraft({ ...item });
                              }}
                              title="Edit shield"
                              className="rounded-full p-0.5 text-[#059669] hover:bg-[#ECFDF5]"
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
                              className="rounded-full p-0.5 text-[#3F5B4D] hover:bg-[#ECFDF5] disabled:opacity-30"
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
                              className="rounded-full p-0.5 text-[#3F5B4D] hover:bg-[#ECFDF5] disabled:opacity-30"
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
                    })
                  )}
                </div>
              </div>
            ))}

            {anyDragActive && (
              <div
                data-shield-new-row="true"
                className={`flex items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-2 text-xs font-semibold transition ${
                  dropNewRowActive
                    ? 'border-[#059669] bg-[#DCFCE7] text-[#065F46]'
                    : 'border-[#B7DEC9] bg-white text-[#3F5B4D]'
                }`}
              >
                {dropNewRowActive && activeShieldDrag?.kind === 'single' ? (
                  <span className="pointer-events-none inline-flex items-center rounded border border-dashed border-[#059669] bg-[#ECFDF5] p-0.5 opacity-80">
                    <img
                      src={buildShieldImageUrl(activeShieldDrag.item)}
                      alt=""
                      className="max-h-6 opacity-75 select-none"
                      draggable={false}
                    />
                  </span>
                ) : (
                  <Plus className="h-3.5 w-3.5 text-[#059669]" />
                )}
                Drop shield here to place on a new line below
              </div>
            )}
          </>
        )}

        {/* Inline Edit Shield Panel */}
        {editingDraft && (
          <form
            onSubmit={handleSaveEdit}
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            onPaste={(e) => e.stopPropagation()}
            className="squircle mt-3 space-y-3 border border-[#CFE4D8] bg-white p-4 shadow-md"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-[#0F1F18]">Edit Shield</span>
                <img
                  src={buildShieldImageUrl(editingDraft)}
                  alt="Preview"
                  className="max-h-7"
                />
              </div>
              <button
                type="button"
                onClick={() => setEditingDraft(null)}
                className="text-xs font-semibold text-[#527362] hover:text-[#0F1F18]"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {editingDraft.directImageUrl ? (
                <>
                  <input
                    type="url"
                    value={editingDraft.directImageUrl}
                    onChange={(e) =>
                      setEditingDraft({
                        ...editingDraft,
                        directImageUrl: e.target.value,
                      })
                    }
                    placeholder="Badge image URL"
                    className={`${inputCls} sm:col-span-2`}
                  />
                  <input
                    type="text"
                    value={editingDraft.alt || editingDraft.title || ''}
                    onChange={(e) =>
                      setEditingDraft({
                        ...editingDraft,
                        alt: e.target.value,
                        title: e.target.value,
                        label: e.target.value,
                      })
                    }
                    placeholder="Alt text / label"
                    className={inputCls}
                  />
                </>
              ) : (
                <>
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
                          setEditingDraft({
                            ...editingDraft,
                            dynamicTarget: e.target.value,
                          })
                        }
                        placeholder="owner/repo or username"
                        className={inputCls}
                      />
                      <input
                        type="text"
                        value={editingDraft.customLabel || ''}
                        onChange={(e) =>
                          setEditingDraft({
                            ...editingDraft,
                            customLabel: e.target.value,
                          })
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

                  <div className="sm:col-span-2">
                    <SimpleIconPicker
                      value={editingDraft.logo || ''}
                      onChange={(slug) => setEditingDraft({ ...editingDraft, logo: slug })}
                      onLucideLoaded={() => setLucideTick((t) => t + 1)}
                    />
                  </div>
                </>
              )}

              <input
                type="url"
                value={editingDraft.linkUrl || ''}
                onChange={(e) =>
                  setEditingDraft({ ...editingDraft, linkUrl: e.target.value })
                }
                placeholder="Click link URL (optional)"
                className={`${inputCls} ${editingDraft.directImageUrl ? '' : 'sm:col-span-2'}`}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingDraft(null)}
                className="squircle-sm border border-[#CFE4D8] bg-white px-4 py-2 text-sm font-semibold text-[#3F5B4D] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="squircle-sm bg-[#059669] px-4 py-2 text-sm font-semibold text-white hover:bg-[#047857]"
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

export const ShieldRowExtension = Node.create<ShieldRowOptions>({
  name: 'shieldRow',
  group: 'block',
  atom: true,
  draggable: false,

  addOptions() {
    return {
      onEditAutoStack: undefined,
    };
  },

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
      autoStackMeta: {
        default: null,
        parseHTML: (el) => {
          const raw = el.getAttribute('data-auto-stack-meta');
          if (!raw) return null;
          try {
            return JSON.parse(raw);
          } catch {
            return null;
          }
        },
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="shield-row"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const extra: Record<string, string> = {
      'data-type': 'shield-row',
      'data-align': HTMLAttributes.align || 'center',
      'data-format': HTMLAttributes.format || 'markdown',
      'data-items': JSON.stringify(HTMLAttributes.items || []),
    };
    if (HTMLAttributes.autoStackMeta) {
      extra['data-auto-stack-meta'] = JSON.stringify(
        HTMLAttributes.autoStackMeta
      );
    }
    return ['div', mergeAttributes(HTMLAttributes, extra)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ShieldRowNodeView, {
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement | null;
        if (!target) return false;
        return Boolean(
          target.closest(
            'button, input, textarea, select, form, [draggable="true"], [data-shield-drag-handle="true"]'
          )
        );
      },
      ignoreMutation: () => true,
    });
  },

  addProseMirrorPlugins() {
    return [
      new Plugin<number | null>({
        key: shieldDropPluginKey,
        state: {
          init: () => null,
          apply: (tr, prev) => {
            const meta = tr.getMeta(shieldDropPluginKey);
            if (meta !== undefined) return meta as number | null;
            if (tr.docChanged && prev !== null) {
              return tr.mapping.map(prev);
            }
            return prev;
          },
        },
        props: {
          decorations(state) {
            const insertPos = shieldDropPluginKey.getState(state);
            if (insertPos === null || insertPos === undefined) {
              return DecorationSet.empty;
            }
            const widget = Decoration.widget(
              insertPos,
              () => {
                const bar = document.createElement('div');
                bar.style.cssText =
                  'position:relative;height:3px;margin:6px 0;border-radius:9999px;background:#059669;pointer-events:none;z-index:40;';
                const pill = document.createElement('span');
                pill.textContent =
                  activeShieldDrag?.kind === 'section'
                    ? 'Drop shield section here'
                    : 'Drop shield here';
                pill.style.cssText =
                  'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:3px 12px;border-radius:9999px;background:#059669;color:#fff;font-size:12px;font-weight:700;white-space:nowrap;box-shadow:0 2px 8px rgba(6,78,59,0.2);';
                bar.appendChild(pill);
                return bar;
              },
              { side: -1 }
            );
            return DecorationSet.create(state.doc, [widget]);
          },
        },
      }),
    ];
  },
});
