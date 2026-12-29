import React from 'react';
import { mergeAttributes, Node } from '@tiptap/core';
import {
  NodeViewContent,
  NodeViewProps,
  NodeViewWrapper,
  ReactNodeViewRenderer,
} from '@tiptap/react';
import {
  AlertTriangle,
  Info,
  Lightbulb,
  MessageSquareWarning,
  OctagonAlert,
  Trash2,
} from 'lucide-react';

export type CalloutKind = 'NOTE' | 'TIP' | 'IMPORTANT' | 'WARNING' | 'CAUTION';

export const CALLOUT_META: Record<
  CalloutKind,
  {
    label: string;
    borderCls: string;
    bgCls: string;
    textCls: string;
    pillActiveCls: string;
    icon: React.FC<{ className?: string }>;
  }
> = {
  NOTE: {
    label: 'Note',
    borderCls: 'border-l-[#0969da] border-[#bfdbfe]',
    bgCls: 'bg-[#eff6ff]/70',
    textCls: 'text-[#0969da]',
    pillActiveCls: 'bg-[#0969da] text-white border-[#0969da]',
    icon: Info,
  },
  TIP: {
    label: 'Tip',
    borderCls: 'border-l-[#1a7f37] border-[#bbf7d0]',
    bgCls: 'bg-[#f0fdf4]/80',
    textCls: 'text-[#1a7f37]',
    pillActiveCls: 'bg-[#1a7f37] text-white border-[#1a7f37]',
    icon: Lightbulb,
  },
  IMPORTANT: {
    label: 'Important',
    borderCls: 'border-l-[#8250df] border-[#ddd6fe]',
    bgCls: 'bg-[#f5f3ff]/80',
    textCls: 'text-[#8250df]',
    pillActiveCls: 'bg-[#8250df] text-white border-[#8250df]',
    icon: MessageSquareWarning,
  },
  WARNING: {
    label: 'Warning',
    borderCls: 'border-l-[#9a6700] border-[#fde68a]',
    bgCls: 'bg-[#fffbeb]/85',
    textCls: 'text-[#9a6700]',
    pillActiveCls: 'bg-[#b45309] text-white border-[#b45309]',
    icon: AlertTriangle,
  },
  CAUTION: {
    label: 'Caution',
    borderCls: 'border-l-[#cf222e] border-[#fecaca]',
    bgCls: 'bg-[#fef2f2]/80',
    textCls: 'text-[#cf222e]',
    pillActiveCls: 'bg-[#cf222e] text-white border-[#cf222e]',
    icon: OctagonAlert,
  },
};

const CalloutNodeView: React.FC<NodeViewProps> = ({
  node,
  deleteNode,
  selected,
}) => {
  const rawKind = String(node.attrs.kind || 'NOTE').toUpperCase() as CalloutKind;
  const kind: CalloutKind = CALLOUT_META[rawKind] ? rawKind : 'NOTE';
  const meta = CALLOUT_META[kind];
  const ActiveIcon = meta.icon;

  return (
    <NodeViewWrapper
      className={`my-4 rounded-r-xl border border-l-4 px-4 py-3 transition ${meta.borderCls} ${meta.bgCls} ${
        selected ? 'ring-2 ring-[#10B981]/30' : ''
      }`}
    >
      {/* Clean Header: Selected Alert Icon + Title + Delete */}
      <div
        contentEditable={false}
        data-callout-controls="true"
        className="mb-1.5 flex items-center justify-between gap-2 select-none"
      >
        <div className={`inline-flex items-center gap-1.5 text-sm font-bold ${meta.textCls}`}>
          <ActiveIcon className="h-4 w-4 shrink-0" />
          <span>{meta.label}</span>
        </div>

        <button
          type="button"
          title="Delete callout"
          onMouseDown={(e) => e.preventDefault()}
          onClick={deleteNode}
          className="rounded-md p-1 text-[#DC2626] opacity-75 transition hover:bg-[#FEE2E2] hover:opacity-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Editable rich-text content */}
      <NodeViewContent className="callout-content text-[15px] leading-relaxed text-[#0F172A] [&>*:last-child]:mb-0" />
    </NodeViewWrapper>
  );
};

export const CalloutExtension = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      kind: {
        default: 'NOTE',
        parseHTML: (el) => {
          const raw = (el.getAttribute('data-kind') || 'NOTE').toUpperCase();
          return CALLOUT_META[raw as CalloutKind] ? raw : 'NOTE';
        },
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="github-callout"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'github-callout',
        'data-kind': (HTMLAttributes.kind || 'NOTE').toUpperCase(),
      }),
      0,
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutNodeView, {
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement | null;
        return Boolean(target?.closest('[data-callout-controls="true"]'));
      },
    });
  },
});
