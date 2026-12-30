import React, { useState } from 'react';
import { mergeAttributes, Node } from '@tiptap/core';
import {
  NodeViewContent,
  NodeViewProps,
  NodeViewWrapper,
  ReactNodeViewRenderer,
} from '@tiptap/react';
import { ChevronDown, ChevronRight, Eye, EyeOff, Trash2 } from 'lucide-react';
import { CursorSafeInput } from '../components/ui/CursorSafeInput';

const CollapsibleNodeView: React.FC<NodeViewProps> = ({
  node,
  updateAttributes,
  deleteNode,
  selected,
}) => {
  const title = (node.attrs.title as string) ?? 'Click to expand';
  const openByDefault = Boolean(node.attrs.openByDefault);
  const [expandedInEditor, setExpandedInEditor] = useState(true);

  return (
    <NodeViewWrapper
      className={`squircle my-4 border transition ${
        selected
          ? 'border-[#10B981] bg-white ring-2 ring-[#10B981]/20'
          : 'border-[#CBD5E1] bg-[#F8FAFC]'
      }`}
    >
      {/* Collapsible Summary Header */}
      <div
        contentEditable={false}
        data-collapsible-controls="true"
        className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] px-3.5 py-2.5 select-none"
      >
        <button
          type="button"
          title={expandedInEditor ? 'Collapse in editor' : 'Expand in editor'}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setExpandedInEditor((v) => !v)}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#059669] transition hover:border-[#10B981] hover:bg-[#ECFDF5]"
        >
          {expandedInEditor ? (
            <ChevronDown className="h-[18px] w-[18px]" />
          ) : (
            <ChevronRight className="h-[18px] w-[18px]" />
          )}
        </button>

        <div className="min-w-[180px] flex-1">
          <CursorSafeInput
            type="text"
            value={title}
            onChangeValue={(nextVal) => updateAttributes({ title: nextVal })}
            placeholder="Summary title (e.g. Click to see installation steps)"
            className="squircle-sm h-9 w-full border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0F172A] placeholder:text-[#64748B] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
          />
        </div>

        <button
          type="button"
          title="Whether this section starts open on GitHub"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => updateAttributes({ openByDefault: !openByDefault })}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-semibold transition ${
            openByDefault
              ? 'border-[#10B981] bg-[#ECFDF5] text-[#065F46]'
              : 'border-[#CBD5E1] bg-white text-[#475569] hover:border-[#10B981] hover:bg-[#ECFDF5] hover:text-[#065F46]'
          }`}
        >
          {openByDefault ? (
            <Eye className="h-4 w-4 text-[#059669]" />
          ) : (
            <EyeOff className="h-4 w-4" />
          )}
          <span>{openByDefault ? 'Default: Open' : 'Default: Closed'}</span>
        </button>

        <button
          type="button"
          title="Delete collapsible section"
          aria-label="Delete collapsible section"
          onMouseDown={(e) => e.preventDefault()}
          onClick={deleteNode}
          className="section-delete-btn shrink-0"
        >
          <Trash2 className="h-[22px] w-[22px]" />
        </button>
      </div>

      {/* Collapsible Editable Content (kept mounted so ProseMirror preserves state) */}
      <div className={expandedInEditor ? 'bg-white px-4 py-3' : 'hidden'}>
        <NodeViewContent className="collapsible-content text-[15px] leading-relaxed text-[#0F172A] [&>*:last-child]:mb-0" />
      </div>

      {!expandedInEditor && (
        <div
          contentEditable={false}
          onClick={() => setExpandedInEditor(true)}
          className="cursor-pointer px-4 py-2 text-xs font-medium text-[#64748B] hover:text-[#059669]"
        >
          Collapsed in editor — click to edit inner content
        </div>
      )}
    </NodeViewWrapper>
  );
};

export const CollapsibleExtension = Node.create({
  name: 'collapsible',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      title: {
        default: 'Click to expand',
        parseHTML: (el) => el.getAttribute('data-title') || 'Click to expand',
      },
      openByDefault: {
        default: false,
        parseHTML: (el) => el.getAttribute('data-open') === 'true',
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="collapsible"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'collapsible',
        'data-title': HTMLAttributes.title || 'Click to expand',
        'data-open': HTMLAttributes.openByDefault ? 'true' : 'false',
      }),
      0,
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CollapsibleNodeView, {
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement | null;
        return Boolean(
          target?.closest('[data-collapsible-controls="true"]') ||
            target?.closest('input, button')
        );
      },
    });
  },
});
