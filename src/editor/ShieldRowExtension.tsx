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
import { Alignment, ShieldItem, ShieldStyle } from '../types/studio';
import { buildShieldImageUrl, createUid } from '../utils/shieldUrl';

type ActiveShieldDrag =
  | { kind: 'single'; sourcePos: number; item: ShieldItem }
  | { kind: 'section'; sourcePos: number; items: ShieldItem[] };

const shieldDropPluginKey = new PluginKey<number | null>('shieldDocumentDrop');

let activeShieldDrag: ActiveShieldDrag | null = null;
const dragListeners = new Set<() => void>();
let globalDragEndBound = false;

function setActiveShieldDrag(next: ActiveShieldDrag | null) {
  activeShieldDrag = next;
  if (next && typeof window !== 'undefined' && !globalDragEndBound) {
    globalDragEndBound = true;
    const onGlobalEnd = () => {
      globalDragEndBound = false;
      window.removeEventListener('dragend', onGlobalEnd, true);
      if (activeShieldDrag) {
        activeShieldDrag = null;
        dragListeners.forEach((fn) => fn());
      }
    };
    window.addEventListener('dragend', onGlobalEnd, true);
  }
  if (next) {
    requestAnimationFrame(() => {
      if (activeShieldDrag === next) {
        dragListeners.forEach((fn) => fn());
      }
    });
  } else {
    dragListeners.forEach((fn) => fn());
  }
}

function clearEditorDropIndicator(editor: Editor) {
  const current = shieldDropPluginKey.getState(editor.state);
  if (current !== null && current !== undefined) {
    editor.view.dispatch(editor.state.tr.setMeta(shieldDropPluginKey, null));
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
  editor,
  getPos,
}) => {
  const items = (node.attrs.items as ShieldItem[]) || [];
  const align = (node.attrs.align as Alignment) || 'center';

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [hoverTargetId, setHoverTargetId] = useState<string | null>(null);
  const [dropTargetRow, setDropTargetRow] = useState<number | null>(null);
  const [dropNewRowActive, setDropNewRowActive] = useState(false);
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

  const resolveDragPayload = (e: React.DragEvent): ActiveShieldDrag | null => {
    if (activeShieldDrag) return activeShieldDrag;
    const raw = e.dataTransfer.getData('application/x-mdstudio-shield');
    if (raw) {
      try {
        return JSON.parse(raw) as ActiveShieldDrag;
      } catch {
        // ignore
      }
    }
    const fallbackId = draggedId || e.dataTransfer.getData('text/plain');
    if (fallbackId && currentPos !== undefined) {
      const localItem = items.find((i) => i.id === fallbackId);
      if (localItem) return { kind: 'single', sourcePos: currentPos, item: localItem };
    }
    return null;
  };

  const handleStartDrag = (e: React.DragEvent, item: ShieldItem) => {
    e.stopPropagation();
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', item.id);
    if (currentPos !== undefined) {
      const payload: ActiveShieldDrag = { kind: 'single', sourcePos: currentPos, item };
      e.dataTransfer.setData('application/x-mdstudio-shield', JSON.stringify(payload));
      setActiveShieldDrag(payload);
    }
    setDraggedId(item.id);
  };

  const handleStartSectionDrag = (e: React.DragEvent) => {
    e.stopPropagation();
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', `section:${currentPos ?? 0}`);
    if (currentPos !== undefined) {
      const payload: ActiveShieldDrag = {
        kind: 'section',
        sourcePos: currentPos,
        items,
      };
      e.dataTransfer.setData('application/x-mdstudio-shield', JSON.stringify(payload));
      setActiveShieldDrag(payload);
    }
    setDraggedId('__section__');
  };

  const handleClearDragState = () => {
    setDraggedId(null);
    setHoverTargetId(null);
    setDropTargetRow(null);
    setDropNewRowActive(false);
    setActiveShieldDrag(null);
    clearEditorDropIndicator(editor);
  };

  const handleDropPlacement = (e: React.DragEvent, placement: DropPlacement) => {
    e.preventDefault();
    e.stopPropagation();
    const payload = resolveDragPayload(e);
    if (payload && currentPos !== undefined) {
      executeShieldDrop(editor, payload, currentPos, placement);
    }
    handleClearDragState();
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
        className={`absolute -top-10 left-1/2 z-30 -translate-x-1/2 transition-opacity ${
          selected || editingDraft
            ? 'pointer-events-auto opacity-100'
            : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100'
        }`}
      >
        <div className="squircle inline-flex items-center gap-1 border border-[#CFE4D8] bg-white px-2.5 py-1 shadow-[0_8px_22px_-4px_rgba(6,78,59,0.16)]">
          <CustomTooltip label="Drag All Shields Anywhere">
            <div
              draggable
              onDragStart={handleStartSectionDrag}
              onDragEnd={handleClearDragState}
              className="squircle-sm flex cursor-grab items-center gap-1 whitespace-nowrap px-2.5 py-1 text-xs font-semibold text-[#2E5240] transition hover:bg-[#ECFDF5] hover:text-[#064E3B] active:cursor-grabbing"
            >
              <GripVertical className="h-4 w-4 text-[#059669]" />
              Drag All
            </div>
          </CustomTooltip>

          <span className="mx-0.5 h-4 w-px bg-[#DCEBE2]" />

          <CustomTooltip label="Align Left">
            <button
              type="button"
              onClick={() => updateAttributes({ align: 'left' })}
              className={`squircle-sm p-1.5 transition ${
                align === 'left'
                  ? 'bg-[#064E3B] text-white'
                  : 'text-[#3F5B4D] hover:bg-[#ECFDF5] hover:text-[#064E3B]'
              }`}
            >
              <AlignLeft className="h-4 w-4" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Align Center">
            <button
              type="button"
              onClick={() => updateAttributes({ align: 'center' })}
              className={`squircle-sm p-1.5 transition ${
                align === 'center'
                  ? 'bg-[#064E3B] text-white'
                  : 'text-[#3F5B4D] hover:bg-[#ECFDF5] hover:text-[#064E3B]'
              }`}
            >
              <AlignCenter className="h-4 w-4" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Align Right">
            <button
              type="button"
              onClick={() => updateAttributes({ align: 'right' })}
              className={`squircle-sm p-1.5 transition ${
                align === 'right'
                  ? 'bg-[#064E3B] text-white'
                  : 'text-[#3F5B4D] hover:bg-[#ECFDF5] hover:text-[#064E3B]'
              }`}
            >
              <AlignRight className="h-4 w-4" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Vertical List (Stack)">
            <button
              type="button"
              onClick={() => updateAttributes({ align: 'stack' })}
              className={`squircle-sm p-1.5 transition ${
                align === 'stack'
                  ? 'bg-[#064E3B] text-white'
                  : 'text-[#3F5B4D] hover:bg-[#ECFDF5] hover:text-[#064E3B]'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </CustomTooltip>

          <span className="mx-1 h-4 w-px bg-[#DCEBE2]" />

          <CustomTooltip label="Add Row Break Below">
            <button
              type="button"
              onClick={addBreak}
              className="squircle-sm flex items-center gap-1 whitespace-nowrap px-2.5 py-1 text-xs font-semibold text-[#065F46] transition hover:bg-[#DCFCE7]"
            >
              <CornerDownLeft className="h-4 w-4 text-[#059669]" />
              Row Break
            </button>
          </CustomTooltip>
        </div>
      </div>

      {/* Shield Rows Container */}
      <div
        data-shield-dropzone="true"
        onDragOver={(e) => {
          if (!anyDragActive) return;
          e.preventDefault();
          clearEditorDropIndicator(editor);
        }}
        className={`squircle relative space-y-2 py-2 pl-7 pr-2.5 transition ${
          selected || editingDraft
            ? 'bg-[#F2FBF6] ring-1 ring-[#10B981]/50'
            : externalDragActive
              ? 'bg-[#ECFDF5]/80 ring-1 ring-dashed ring-[#059669]/60'
              : 'hover:bg-[#F8FCFA]'
        } ${draggedId === '__section__' ? 'opacity-45' : ''}`}
      >
        {/* Left-edge Grab Handle for dragging all shields in this section */}
        <div
          draggable
          onDragStart={handleStartSectionDrag}
          onDragEnd={handleClearDragState}
          title="Drag entire shield section anywhere in README"
          className={`absolute left-1.5 top-1/2 flex h-7 w-4 -translate-y-1/2 cursor-grab items-center justify-center rounded-md text-[#84A393] transition hover:bg-[#DCFCE7] hover:text-[#064E3B] active:cursor-grabbing ${
            selected || editingDraft
              ? 'opacity-100'
              : 'opacity-40 group-hover:opacity-100'
          }`}
        >
          <GripVertical className="h-4 w-4" />
        </div>
        {align === 'stack' ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setDropTargetRow(0);
            }}
            onDragLeave={() => setDropTargetRow(null)}
            onDrop={(e) => handleDropPlacement(e, { type: 'new-row' })}
            className={`flex flex-col items-start gap-2 rounded-lg py-1 pl-2 transition ${
              dropTargetRow === 0 && externalDragActive
                ? 'bg-[#FEF3C7]/60 ring-1 ring-dashed ring-[#D98A0F]'
                : ''
            }`}
          >
            {items.map((item, flatIdx) => {
              if (item.kind === 'break') return null;
              return (
                <div
                  key={item.id}
                  draggable
                  onDragStart={(e) => handleStartDrag(e, item)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setHoverTargetId(item.id);
                    setDropTargetRow(null);
                  }}
                  onDrop={(e) =>
                    handleDropPlacement(e, { type: 'badge', targetId: item.id })
                  }
                  onDragEnd={handleClearDragState}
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
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDropTargetRow(bucket.rowIndex);
                    setDropNewRowActive(false);
                  }}
                  onDragLeave={() => setDropTargetRow(null)}
                  onDrop={(e) =>
                    handleDropPlacement(e, { type: 'row', rowIndex: bucket.rowIndex })
                  }
                  className={`flex min-h-[44px] flex-wrap items-center gap-2 rounded-lg px-2 py-1.5 transition ${justifyCls} ${
                    dropTargetRow === bucket.rowIndex
                      ? 'bg-[#DCFCE7] ring-1 ring-dashed ring-[#059669]'
                      : bucket.items.length === 0
                        ? 'border border-dashed border-[#B7DEC9] bg-white/80'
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
                        onDragStart={(e) => handleStartDrag(e, item)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setHoverTargetId(item.id);
                          setDropTargetRow(null);
                          setDropNewRowActive(false);
                        }}
                        onDrop={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const after =
                            externalDragActive && e.clientX > rect.left + rect.width / 2;
                          handleDropPlacement(e, {
                            type: 'badge',
                            targetId: item.id,
                            after: externalDragActive ? after : undefined,
                          });
                        }}
                        onDragEnd={handleClearDragState}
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
                    ))
                  )}
                </div>
              </div>
            ))}

            {anyDragActive && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDropNewRowActive(true);
                  setDropTargetRow(null);
                  setHoverTargetId(null);
                }}
                onDragLeave={() => setDropNewRowActive(false)}
                onDrop={(e) => handleDropPlacement(e, { type: 'new-row' })}
                className={`flex items-center justify-center gap-1.5 rounded-lg border border-dashed px-3 py-2 text-xs font-semibold transition ${
                  dropNewRowActive
                    ? 'border-[#059669] bg-[#DCFCE7] text-[#065F46]'
                    : 'border-[#B7DEC9] bg-white text-[#3F5B4D]'
                }`}
              >
                <Plus className="h-3.5 w-3.5 text-[#059669]" />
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
        if (
          event.type === 'dragstart' ||
          event.type === 'dragenter' ||
          event.type === 'dragover' ||
          event.type === 'dragleave' ||
          event.type === 'drop' ||
          event.type === 'dragend'
        ) {
          return true;
        }
        const target = event.target as HTMLElement | null;
        if (!target) return false;
        return Boolean(
          target.closest('button, input, textarea, select, form, [draggable="true"]')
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
          handleDOMEvents: {
            dragover(view, event) {
              const drag = activeShieldDrag;
              if (!drag) return false;
              const target = event.target as HTMLElement | null;
              if (target?.closest('[data-shield-dropzone="true"]')) {
                return false;
              }
              event.preventDefault();
              if (event.dataTransfer) {
                event.dataTransfer.dropEffect = 'move';
              }
              const nextPos = resolveDocumentDropPos(view, event.clientY, drag);
              const prevPos = shieldDropPluginKey.getState(view.state);
              if (prevPos !== nextPos) {
                view.dispatch(view.state.tr.setMeta(shieldDropPluginKey, nextPos));
              }
              return true;
            },
            dragleave(view, event) {
              const related = event.relatedTarget as globalThis.Node | null;
              if (related && view.dom.contains(related)) return false;
              const prevPos = shieldDropPluginKey.getState(view.state);
              if (prevPos !== null && prevPos !== undefined) {
                view.dispatch(view.state.tr.setMeta(shieldDropPluginKey, null));
              }
              return false;
            },
            drop(view, event) {
              let drag = activeShieldDrag;
              if (!drag && event.dataTransfer) {
                const raw = event.dataTransfer.getData('application/x-mdstudio-shield');
                if (raw) {
                  try {
                    drag = JSON.parse(raw) as ActiveShieldDrag;
                  } catch {
                    // ignore
                  }
                }
              }
              if (!drag) return false;
              const target = event.target as HTMLElement | null;
              if (target?.closest('[data-shield-dropzone="true"]')) {
                return false;
              }
              event.preventDefault();
              event.stopPropagation();

              const insertPos = resolveDocumentDropPos(view, event.clientY, drag);
              const prevPos = shieldDropPluginKey.getState(view.state);
              if (prevPos !== null && prevPos !== undefined) {
                view.dispatch(view.state.tr.setMeta(shieldDropPluginKey, null));
              }
              if (insertPos !== null) {
                executeDocumentDrop(view, drag, insertPos);
              }
              setActiveShieldDrag(null);
              return true;
            },
          },
        },
      }),
    ];
  },
});
