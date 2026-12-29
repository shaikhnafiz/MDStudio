import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Editor } from '@tiptap/react';
import { Node as PMNode } from '@tiptap/pm/model';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronRight,
  ChevronsUpDown,
  Code,
  Copy,
  GripVertical,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Info,
  List,
  ListOrdered,
  Quote,
  Trash2,
  Type,
} from 'lucide-react';
import { CALLOUT_META, CalloutKind } from '../editor/CalloutExtension';

interface BlockHandleOverlayProps {
  editor: Editor;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

interface TopBlockInfo {
  pos: number;
  node: PMNode;
  top: number;
  bottom: number;
  left: number;
  height: number;
}

type ConvertibleType =
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'bulletList'
  | 'orderedList'
  | 'blockquote'
  | 'callout'
  | 'collapsible'
  | 'codeBlock';

const CONVERTIBLE_TYPES = new Set([
  'paragraph',
  'heading',
  'bulletList',
  'orderedList',
  'blockquote',
  'callout',
  'collapsible',
  'codeBlock',
]);

const CONVERT_OPTIONS: {
  id: ConvertibleType;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'paragraph', label: 'Text / Paragraph', icon: Type },
  { id: 'h1', label: 'Heading 1', icon: Heading1 },
  { id: 'h2', label: 'Heading 2', icon: Heading2 },
  { id: 'h3', label: 'Heading 3', icon: Heading3 },
  { id: 'h4', label: 'Heading 4', icon: Heading4 },
  { id: 'bulletList', label: 'Bullet List', icon: List },
  { id: 'orderedList', label: 'Numbered List', icon: ListOrdered },
  { id: 'blockquote', label: 'Blockquote', icon: Quote },
  { id: 'callout', label: 'GitHub Alert', icon: Info },
  { id: 'collapsible', label: 'Collapsible', icon: ChevronsUpDown },
  { id: 'codeBlock', label: 'Code Block', icon: Code },
];

function getBlockActiveConvertId(node: PMNode): ConvertibleType | null {
  switch (node.type.name) {
    case 'paragraph':
      return 'paragraph';
    case 'heading': {
      const lvl = Number(node.attrs?.level || 1);
      if (lvl === 1) return 'h1';
      if (lvl === 2) return 'h2';
      if (lvl === 3) return 'h3';
      return 'h4';
    }
    case 'bulletList':
      return 'bulletList';
    case 'orderedList':
      return 'orderedList';
    case 'blockquote':
      return 'blockquote';
    case 'callout':
      return 'callout';
    case 'collapsible':
      return 'collapsible';
    case 'codeBlock':
      return 'codeBlock';
    default:
      return null;
  }
}

function getBlockLabel(node: PMNode): string {
  switch (node.type.name) {
    case 'paragraph':
      return 'Paragraph';
    case 'heading':
      return `Heading ${node.attrs?.level || 1}`;
    case 'bulletList':
      return 'Bullet List';
    case 'orderedList':
      return 'Numbered List';
    case 'blockquote':
      return 'Blockquote';
    case 'callout':
      return `Alert (${String(node.attrs?.kind || 'NOTE')})`;
    case 'collapsible':
      return 'Collapsible';
    case 'codeBlock':
      return 'Code Block';
    case 'table':
      return 'Table';
    case 'imageGrid':
      return 'Image Grid';
    case 'videoEmbed':
      return 'Video Embed';
    case 'shieldRow':
      return 'Shield Section';
    case 'sectionNavbar':
      return 'Section Navbar';
    case 'horizontalRule':
      return 'Divider';
    default:
      return 'Section';
  }
}

export const BlockHandleOverlay: React.FC<BlockHandleOverlayProps> = ({
  editor,
  containerRef,
}) => {
  const [activeBlock, setActiveBlock] = useState<TopBlockInfo | null>(null);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [totalBlocks, setTotalBlocks] = useState<number>(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [alertSubOpen, setAlertSubOpen] = useState(false);
  const [dropIndicator, setDropIndicator] = useState<{
    y: number;
    targetPos: number;
  } | null>(null);

  const menuOpenRef = useRef(false);
  const draggingBlockRef = useRef<{ pos: number; nodeSize: number } | null>(null);
  const dropTargetRef = useRef<{ y: number; targetPos: number } | null>(null);
  const handleElRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    menuOpenRef.current = menuOpen;
  }, [menuOpen]);

  const readTopBlocks = useCallback((): TopBlockInfo[] => {
    const container = containerRef.current;
    if (!container) return [];
    const cRect = container.getBoundingClientRect();
    const list: TopBlockInfo[] = [];

    editor.state.doc.forEach((node, pos) => {
      const dom = editor.view.nodeDOM(pos);
      if (!(dom instanceof HTMLElement)) return;
      const r = dom.getBoundingClientRect();
      list.push({
        pos,
        node,
        top: r.top - cRect.top,
        bottom: r.bottom - cRect.top,
        left: r.left - cRect.left,
        height: r.height,
      });
    });

    return list;
  }, [editor, containerRef]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (menuOpenRef.current || draggingBlockRef.current) return;
      const target = e.target as HTMLElement | null;
      if (target && handleElRef.current?.contains(target)) return;

      const cRect = container.getBoundingClientRect();
      const relY = e.clientY - cRect.top;
      const blocks = readTopBlocks();
      setTotalBlocks(blocks.length);
      if (blocks.length === 0) {
        setActiveBlock(null);
        return;
      }

      let foundIdx = blocks.findIndex(
        (b) => relY >= b.top - 6 && relY <= b.bottom + 6
      );
      if (foundIdx === -1) {
        // Pick closest block vertically if within canvas
        if (relY >= 0 && relY <= cRect.height) {
          let bestDist = Infinity;
          blocks.forEach((b, idx) => {
            const dist =
              relY < b.top ? b.top - relY : relY > b.bottom ? relY - b.bottom : 0;
            if (dist < bestDist) {
              bestDist = dist;
              foundIdx = idx;
            }
          });
          if (bestDist > 36) foundIdx = -1;
        }
      }

      if (foundIdx >= 0) {
        setActiveBlock(blocks[foundIdx]);
        setActiveIdx(foundIdx);
      } else {
        setActiveBlock(null);
      }
    };

    const handleMouseLeave = () => {
      if (menuOpenRef.current || draggingBlockRef.current) return;
      setActiveBlock(null);
    };

    container.addEventListener('mousemove', handleMouseMove);
    container.addEventListener('mouseleave', handleMouseLeave);
    return () => {
      container.removeEventListener('mousemove', handleMouseMove);
      container.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [containerRef, readTopBlocks]);

  // Close menu on outside mousedown
  useEffect(() => {
    if (!menuOpen) return;
    const onDocDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && handleElRef.current?.contains(target)) return;
      setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, [menuOpen]);

  // Capture-phase dragover & drop on container so inner NodeViews never swallow block reordering
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleDragOverCapture = (e: DragEvent) => {
      const drag = draggingBlockRef.current;
      if (!drag) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'move';
      }

      const cRect = container.getBoundingClientRect();
      const relY = e.clientY - cRect.top;
      const blocks = readTopBlocks();
      if (blocks.length === 0) return;

      let chosen = {
        y: blocks[blocks.length - 1].bottom + 4,
        targetPos: editor.state.doc.content.size,
      };

      for (const b of blocks) {
        const mid = b.top + b.height / 2;
        if (relY < mid) {
          chosen = {
            y: b.top - 4,
            targetPos: b.pos,
          };
          break;
        }
      }

      dropTargetRef.current = chosen;
      setDropIndicator(chosen);
    };

    const handleDropCapture = (e: DragEvent) => {
      const drag = draggingBlockRef.current;
      if (!drag) return;
      e.preventDefault();
      e.stopPropagation();

      const drop = dropTargetRef.current;
      draggingBlockRef.current = null;
      dropTargetRef.current = null;
      setDropIndicator(null);

      if (!drop) return;
      const { state } = editor;
      const sourceNode = state.doc.nodeAt(drag.pos);
      if (!sourceNode) return;

      const sourceEnd = drag.pos + sourceNode.nodeSize;
      if (drop.targetPos === drag.pos || drop.targetPos === sourceEnd) {
        return;
      }

      const tr = state.tr;
      if (drop.targetPos > drag.pos) {
        tr.insert(drop.targetPos, sourceNode);
        tr.delete(drag.pos, sourceEnd);
      } else {
        tr.delete(drag.pos, sourceEnd);
        tr.insert(drop.targetPos, sourceNode);
      }
      editor.view.dispatch(tr);
      editor.commands.focus();
      setActiveBlock(null);
    };

    container.addEventListener('dragover', handleDragOverCapture, true);
    container.addEventListener('drop', handleDropCapture, true);
    return () => {
      container.removeEventListener('dragover', handleDragOverCapture, true);
      container.removeEventListener('drop', handleDropCapture, true);
    };
  }, [containerRef, editor, readTopBlocks]);

  const handleConvertBlock = (target: ConvertibleType, alertKind?: CalloutKind) => {
    if (!activeBlock) return;
    const { pos } = activeBlock;
    const { schema } = editor.state;
    const currentNode = editor.state.doc.nodeAt(pos);
    if (!currentNode) return;

    const currentId = getBlockActiveConvertId(currentNode);
    if (currentId === target && !(target === 'callout' && alertKind)) {
      setMenuOpen(false);
      setAlertSubOpen(false);
      return;
    }

    if (currentNode.type.name === 'callout' && target === 'callout' && alertKind) {
      const tr = editor.state.tr.setNodeMarkup(pos, undefined, {
        ...currentNode.attrs,
        kind: alertKind,
      });
      editor.view.dispatch(tr);
      setMenuOpen(false);
      setAlertSubOpen(false);
      return;
    }

    // Collect paragraph-level inline fragments (or plain text lines) from the source block
    const extractInlineFragments = (src: PMNode) => {
      if (src.type.name === 'paragraph' || src.type.name === 'heading') {
        return [src.content];
      }
      if (src.type.name === 'bulletList' || src.type.name === 'orderedList') {
        const list: typeof src.content[] = [];
        src.forEach((li) => {
          const firstChild = li.firstChild;
          if (firstChild && firstChild.isTextblock) {
            list.push(firstChild.content);
          } else {
            const txt = li.textContent;
            list.push(
              txt
                ? schema.nodes.paragraph.create(null, schema.text(txt)).content
                : schema.nodes.paragraph.create().content
            );
          }
        });
        return list.length > 0 ? list : [schema.nodes.paragraph.create().content];
      }
      if (
        src.type.name === 'blockquote' ||
        src.type.name === 'callout' ||
        src.type.name === 'collapsible'
      ) {
        const list: typeof src.content[] = [];
        src.forEach((child) => {
          if (child.isTextblock) {
            list.push(child.content);
          }
        });
        return list.length > 0 ? list : [schema.nodes.paragraph.create().content];
      }
      if (src.type.name === 'codeBlock') {
        const lines = (src.textContent || '').split('\n');
        return lines.map((line) =>
          line
            ? schema.nodes.paragraph.create(null, schema.text(line)).content
            : schema.nodes.paragraph.create().content
        );
      }
      return [schema.nodes.paragraph.create().content];
    };

    let replacements: PMNode[] = [];

    if (
      (currentNode.type.name === 'bulletList' && target === 'orderedList') ||
      (currentNode.type.name === 'orderedList' && target === 'bulletList')
    ) {
      const targetListNode =
        target === 'bulletList'
          ? schema.nodes.bulletList
          : schema.nodes.orderedList;
      replacements = [targetListNode.create(null, currentNode.content)];
    } else if (target === 'codeBlock') {
      let codeText = '';
      if (
        currentNode.type.name === 'bulletList' ||
        currentNode.type.name === 'orderedList'
      ) {
        const lines: string[] = [];
        currentNode.forEach((li) => lines.push(li.textContent));
        codeText = lines.join('\n');
      } else if (
        currentNode.type.name === 'blockquote' ||
        currentNode.type.name === 'callout' ||
        currentNode.type.name === 'collapsible'
      ) {
        const lines: string[] = [];
        currentNode.forEach((child) => lines.push(child.textContent));
        codeText = lines.join('\n');
      } else {
        codeText = currentNode.textContent;
      }
      replacements = [
        schema.nodes.codeBlock.create(
          null,
          codeText ? schema.text(codeText) : undefined
        ),
      ];
    } else if (target === 'paragraph') {
      const frags = extractInlineFragments(currentNode);
      const align = currentNode.attrs?.textAlign;
      replacements = frags.map((frag) =>
        schema.nodes.paragraph.create(align ? { textAlign: align } : null, frag)
      );
    } else if (
      target === 'h1' ||
      target === 'h2' ||
      target === 'h3' ||
      target === 'h4'
    ) {
      const level = Number(target.slice(1));
      const frags = extractInlineFragments(currentNode);
      const align = currentNode.attrs?.textAlign;
      replacements = frags.map((frag) =>
        schema.nodes.heading.create(
          { level, ...(align ? { textAlign: align } : {}) },
          frag
        )
      );
    } else if (target === 'bulletList' || target === 'orderedList') {
      const frags = extractInlineFragments(currentNode);
      const listItems = frags.map((frag) =>
        schema.nodes.listItem.create(
          null,
          schema.nodes.paragraph.create(null, frag)
        )
      );
      const listType =
        target === 'bulletList'
          ? schema.nodes.bulletList
          : schema.nodes.orderedList;
      replacements = [listType.create(null, listItems)];
    } else if (target === 'blockquote') {
      const frags = extractInlineFragments(currentNode);
      const paras = frags.map((frag) =>
        schema.nodes.paragraph.create(null, frag)
      );
      replacements = [schema.nodes.blockquote.create(null, paras)];
    } else if (target === 'callout' && schema.nodes.callout) {
      const frags = extractInlineFragments(currentNode);
      const paras = frags.map((frag) =>
        schema.nodes.paragraph.create(null, frag)
      );
      replacements = [
        schema.nodes.callout.create({ kind: alertKind || 'NOTE' }, paras),
      ];
    } else if (target === 'collapsible' && schema.nodes.collapsible) {
      const frags = extractInlineFragments(currentNode);
      const paras = frags.map((frag) =>
        schema.nodes.paragraph.create(null, frag)
      );
      replacements = [
        schema.nodes.collapsible.create(
          { title: 'Click to expand', openByDefault: false },
          paras
        ),
      ];
    }

    if (replacements.length > 0) {
      const tr = editor.state.tr.replaceWith(
        pos,
        pos + currentNode.nodeSize,
        replacements
      );
      editor.view.dispatch(tr);
      editor.chain().focus().setTextSelection(Math.min(pos + 1, editor.state.doc.content.size)).run();
    }

    setMenuOpen(false);
    setAlertSubOpen(false);
    requestAnimationFrame(() => {
      const updated = readTopBlocks();
      if (updated[activeIdx]) {
        setActiveBlock(updated[activeIdx]);
      } else {
        setActiveBlock(null);
      }
    });
  };

  const handleMoveStep = (direction: -1 | 1) => {
    if (!activeBlock) return;
    const blocks = readTopBlocks();
    const idx = blocks.findIndex((b) => b.pos === activeBlock.pos);
    if (idx === -1) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= blocks.length) return;

    const src = blocks[idx];
    const dst = blocks[targetIdx];
    const tr = editor.state.tr;

    if (direction === -1) {
      tr.delete(src.pos, src.pos + src.node.nodeSize);
      tr.insert(dst.pos, src.node);
    } else {
      const insertAt = dst.pos + dst.node.nodeSize;
      tr.insert(insertAt, src.node);
      tr.delete(src.pos, src.pos + src.node.nodeSize);
    }
    editor.view.dispatch(tr);
    setMenuOpen(false);
    setAlertSubOpen(false);
    requestAnimationFrame(() => {
      const updated = readTopBlocks();
      if (updated[targetIdx]) {
        setActiveBlock(updated[targetIdx]);
        setActiveIdx(targetIdx);
      }
    });
  };

  const handleDuplicateBlock = () => {
    if (!activeBlock) return;
    const currentNode = editor.state.doc.nodeAt(activeBlock.pos);
    if (!currentNode) return;
    const insertAt = activeBlock.pos + currentNode.nodeSize;
    const tr = editor.state.tr.insert(insertAt, currentNode);
    editor.view.dispatch(tr);
    setMenuOpen(false);
  };

  const handleDeleteBlock = () => {
    if (!activeBlock) return;
    const { state } = editor;
    const currentNode = state.doc.nodeAt(activeBlock.pos);
    if (!currentNode) return;
    const tr =
      state.doc.childCount <= 1
        ? state.tr.replaceWith(
            activeBlock.pos,
            activeBlock.pos + currentNode.nodeSize,
            state.schema.nodes.paragraph.create()
          )
        : state.tr.delete(
            activeBlock.pos,
            activeBlock.pos + currentNode.nodeSize
          );
    editor.view.dispatch(tr);
    setMenuOpen(false);
    setActiveBlock(null);
  };

  const isConvertible =
    activeBlock !== null && CONVERTIBLE_TYPES.has(activeBlock.node.type.name);
  const currentConvertId = activeBlock
    ? getBlockActiveConvertId(activeBlock.node)
    : null;

  return (
    <>
      {/* Horizontal Drop Indicator Line when dragging a section */}
      {dropIndicator && (
        <div
          style={{ top: dropIndicator.y }}
          className="pointer-events-none absolute left-8 right-6 z-40 h-0.5 rounded-full bg-[#059669] shadow-[0_0_0_2px_rgba(16,185,129,0.25)]"
        >
          <span className="absolute -left-1.5 -top-1 h-2.5 w-2.5 rounded-full bg-[#059669]" />
          <span className="absolute left-1/2 -top-3 -translate-x-1/2 rounded-full bg-[#059669] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
            Drop section here
          </span>
        </div>
      )}

      {/* Left-Gutter Grip Handle + Clickable Convert/Organize Popover */}
      {activeBlock && (
        <div
          ref={handleElRef}
          style={{
            left: Math.max(6, activeBlock.left - 34),
            top:
              activeBlock.node.type.name === 'horizontalRule'
                ? activeBlock.top - 10
                : activeBlock.top + 3,
          }}
          className="absolute z-30 flex items-start"
        >
          <button
            type="button"
            draggable
            title="Drag to reorder section · Click to convert or manage"
            aria-label="Drag to reorder or click to convert section"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((o) => {
                if (o) setAlertSubOpen(false);
                return !o;
              });
            }}
            onDragStart={(e) => {
              setMenuOpen(false);
              draggingBlockRef.current = {
                pos: activeBlock.pos,
                nodeSize: activeBlock.node.nodeSize,
              };
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData(
                'application/x-mdstudio-block',
                JSON.stringify({
                  pos: activeBlock.pos,
                  nodeSize: activeBlock.node.nodeSize,
                })
              );
            }}
            onDragEnd={() => {
              draggingBlockRef.current = null;
              dropTargetRef.current = null;
              setDropIndicator(null);
            }}
            className={`flex h-7 w-6 cursor-grab items-center justify-center rounded-md border transition active:cursor-grabbing ${
              menuOpen
                ? 'border-[#10B981] bg-[#ECFDF5] text-[#065F46]'
                : 'border-transparent bg-white/90 text-[#64748B] hover:border-[#CBE7D6] hover:bg-[#ECFDF5] hover:text-[#059669]'
            }`}
          >
            <GripVertical className="h-4 w-4" />
          </button>

          {menuOpen && (
            <div
              onMouseDown={(e) => e.stopPropagation()}
              className="squircle ml-1.5 w-56 border border-[#CFE4D8] bg-white p-1.5 shadow-[0_16px_40px_-10px_rgba(6,78,59,0.22)]"
            >
              <div className="border-b border-[#E6F4EC] px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#527362]">
                {getBlockLabel(activeBlock.node)}
              </div>

              {activeBlock.node.type.name === 'callout' && (
                <div className="border-b border-[#E6F4EC] py-1">
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#84A393]">
                    Alert Type
                  </div>
                  <div className="space-y-0.5">
                    {(Object.keys(CALLOUT_META) as CalloutKind[]).map((k) => {
                      const kMeta = CALLOUT_META[k];
                      const KIcon = kMeta.icon;
                      const isCurrent =
                        String(activeBlock.node.attrs?.kind || 'NOTE').toUpperCase() === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => handleConvertBlock('callout', k)}
                          className={`squircle-sm flex w-full items-center justify-between px-2.5 py-1.5 text-left text-xs font-medium transition ${
                            isCurrent
                              ? 'bg-[#DCFCE7] font-semibold text-[#065F46]'
                              : 'text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <KIcon className={`h-3.5 w-3.5 ${kMeta.textCls}`} />
                            <span>{kMeta.label}</span>
                          </span>
                          {isCurrent && <Check className="h-3.5 w-3.5 text-[#059669]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {isConvertible && (
                <div className="border-b border-[#E6F4EC] py-1">
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#84A393]">
                    Convert To
                  </div>
                  <div className="space-y-0.5">
                    {CONVERT_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const isCurrent = currentConvertId === opt.id;
                      if (opt.id === 'callout') {
                        if (activeBlock.node.type.name === 'callout') return null;
                        return (
                          <div
                            key={opt.id}
                            className="relative"
                            onMouseEnter={() => setAlertSubOpen(true)}
                            onMouseLeave={() => setAlertSubOpen(false)}
                          >
                            <button
                              type="button"
                              onClick={() => setAlertSubOpen((v) => !v)}
                              className="squircle-sm flex w-full items-center justify-between px-2.5 py-1.5 text-left text-xs font-medium text-[#0F1F18] transition hover:bg-[#ECFDF5] hover:text-[#064E3B]"
                            >
                              <span className="flex items-center gap-2">
                                <Icon className="h-3.5 w-3.5 text-[#059669]" />
                                <span>{opt.label}</span>
                              </span>
                              <ChevronRight className="h-3.5 w-3.5 text-[#648071]" />
                            </button>

                            {alertSubOpen && (
                              <div className="squircle absolute left-full top-0 z-50 ml-1 w-40 border border-[#CFE4D8] bg-white p-1 shadow-[0_14px_34px_-8px_rgba(6,78,59,0.2)]">
                                {(Object.keys(CALLOUT_META) as CalloutKind[]).map((k) => {
                                  const kMeta = CALLOUT_META[k];
                                  const KIcon = kMeta.icon;
                                  return (
                                    <button
                                      key={k}
                                      type="button"
                                      onClick={() => handleConvertBlock('callout', k)}
                                      className="squircle-sm flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-[#0F1F18] transition hover:bg-[#ECFDF5] hover:text-[#064E3B]"
                                    >
                                      <KIcon className={`h-3.5 w-3.5 ${kMeta.textCls}`} />
                                      <span>{kMeta.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      }
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleConvertBlock(opt.id)}
                          className={`squircle-sm flex w-full items-center justify-between px-2.5 py-1.5 text-left text-xs font-medium transition ${
                            isCurrent
                              ? 'bg-[#DCFCE7] font-semibold text-[#065F46]'
                              : 'text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <Icon className="h-3.5 w-3.5 text-[#059669]" />
                            <span>{opt.label}</span>
                          </span>
                          {isCurrent && <Check className="h-3.5 w-3.5 text-[#059669]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-0.5 pt-1">
                <button
                  type="button"
                  disabled={activeIdx <= 0}
                  onClick={() => handleMoveStep(-1)}
                  className="squircle-sm flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-[#0F1F18] transition hover:bg-[#ECFDF5] hover:text-[#064E3B] disabled:opacity-40"
                >
                  <ArrowUp className="h-3.5 w-3.5 text-[#059669]" />
                  <span>Move Up</span>
                </button>
                <button
                  type="button"
                  disabled={activeIdx >= totalBlocks - 1}
                  onClick={() => handleMoveStep(1)}
                  className="squircle-sm flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-[#0F1F18] transition hover:bg-[#ECFDF5] hover:text-[#064E3B] disabled:opacity-40"
                >
                  <ArrowDown className="h-3.5 w-3.5 text-[#059669]" />
                  <span>Move Down</span>
                </button>
                <button
                  type="button"
                  onClick={handleDuplicateBlock}
                  className="squircle-sm flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-[#0F1F18] transition hover:bg-[#ECFDF5] hover:text-[#064E3B]"
                >
                  <Copy className="h-3.5 w-3.5 text-[#059669]" />
                  <span>Duplicate Section</span>
                </button>
                <button
                  type="button"
                  onClick={handleDeleteBlock}
                  className="squircle-sm flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs font-semibold text-[#DC2626] transition hover:bg-[#FEF2F2]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Section</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};
