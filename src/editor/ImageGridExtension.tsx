import React, { useEffect, useRef, useState } from 'react';
import { mergeAttributes, Node } from '@tiptap/core';
import { NodeViewProps, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import {
  Columns2,
  Columns3,
  Grid2x2,
  Image as ImageIcon,
  Images,
  Info,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { RepoImagePickerModal } from '../components/RepoImagePickerModal';
import { CursorSafeInput } from '../components/ui/CursorSafeInput';
import { CustomTooltip } from '../components/ui/CustomTooltip';
import { ImageGridLayout, ImageSlot } from '../types/studio';
import {
  createEmptyImageSlot,
  IMAGE_PLACEHOLDER_TEXT,
  syncImageGridSlots,
} from '../utils/readmeBlocks';
import {
  resolveRepoImagePreview,
  useGitHubRepoState,
} from '../utils/githubRepoStore';
import {
  getLocalPreview,
  registerLocalPreview,
  subscribeLocalPreviews,
} from '../utils/localPreviewStore';
import { extractCleanMediaUrl } from '../utils/tiptapMarkdown';

const ImageGridNodeView: React.FC<NodeViewProps> = ({
  node,
  updateAttributes,
  deleteNode,
  selected,
}) => {
  const layout = (node.attrs.layout as ImageGridLayout) || '2-col';
  const width = (node.attrs.width as string) || '100%';
  const parsedWidth = Number.parseInt(width, 10);
  const numericWidth = Number.isFinite(parsedWidth)
    ? Math.max(1, Math.min(100, parsedWidth))
    : 100;
  const showCaptions = node.attrs.showCaptions !== false;
  const slots = (node.attrs.slots as ImageSlot[]) || [
    createEmptyImageSlot(0),
    createEmptyImageSlot(1),
  ];

  const [localPreviews, setLocalPreviews] = useState<Record<string, string>>({});
  const [failedUrls, setFailedUrls] = useState<Record<string, string>>({});
  const [draggingSlotId, setDraggingSlotId] = useState<string | null>(null);
  const [pickerSlotId, setPickerSlotId] = useState<string | null>(null);
  const [, setPreviewTick] = useState(0);
  const fileInputsRef = useRef<Record<string, HTMLInputElement | null>>({});
  const gh = useGitHubRepoState();

  useEffect(() => {
    return subscribeLocalPreviews(() => setPreviewTick((t) => t + 1));
  }, []);

  // Auto-resolve relative paths & private repo raw URLs when connected repo or slot URLs change
  useEffect(() => {
    if (!gh.selectedRepo) return;
    slots.forEach((slot) => {
      if (slot.src.trim()) {
        void resolveRepoImagePreview(slot.src);
      }
    });
  }, [slots, gh.selectedRepo, gh.selectedBranch, gh.repoImages]);

  const handleLayoutChange = (nextLayout: ImageGridLayout) => {
    updateAttributes({
      layout: nextLayout,
      slots: syncImageGridSlots(slots, nextLayout),
    });
  };

  const updateSlot = (slotId: string, patch: Partial<ImageSlot>) => {
    updateAttributes({
      slots: slots.map((s) => (s.id === slotId ? { ...s, ...patch } : s)),
    });
  };

  const handleLocalFile = (slotId: string, file: File) => {
    if (!file.type.startsWith('image/')) return;
    const objUrl = URL.createObjectURL(file);
    const repoPath = `./assets/${file.name}`;
    registerLocalPreview(repoPath, objUrl);
    setLocalPreviews((prev) => ({ ...prev, [slotId]: objUrl }));
    updateSlot(slotId, {
      src: repoPath,
    });
  };

  const slotInputCls =
    'squircle-sm h-11 w-full border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-[15px] text-[#0F172A] placeholder:text-[#64748B] transition focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/20';

  return (
    <NodeViewWrapper
      contentEditable={false}
      onClick={(e: React.MouseEvent) => e.stopPropagation()}
      className={`squircle my-6 border p-5 transition ${
        selected
          ? 'border-[#10B981] bg-white'
          : 'border-[#CBD5E1] bg-[#F8FAFC]'
      }`}
    >
      {/* Clean Single-Line Grid Toolbar (Flat Segmented Toggles, Placeholder-Free Switch & Lift Delete) */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E2E8F0] pb-3.5 pt-0.5">
        <div
          role="group"
          aria-label="Image grid layout"
          className="section-toggle-track inline-flex shrink-0 items-center gap-0.5 rounded-xl p-1"
        >
          {(
            [
              { id: '1-col', tip: '1 Full Image', icon: Square },
              { id: '2-col', tip: '2 Side-by-Side', icon: Columns2 },
              { id: '3-col', tip: '3 Columns', icon: Columns3 },
              { id: '2x2', tip: '2×2 Grid', icon: Grid2x2 },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            const active = layout === opt.id;
            return (
              <CustomTooltip key={opt.id} label={opt.tip}>
                <button
                  type="button"
                  aria-label={opt.tip}
                  aria-pressed={active}
                  onClick={() => handleLayoutChange(opt.id)}
                  className={`section-toggle-btn flex h-9 w-10 shrink-0 items-center justify-center rounded-lg ${
                    active ? 'is-active' : ''
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </button>
              </CustomTooltip>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-4">
          <div className="flex h-11 shrink-0 items-center gap-2.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5">
            <span className="text-sm font-semibold text-[#334155]">Width</span>
            <input
              type="range"
              min={1}
              max={100}
              step={1}
              value={numericWidth}
              aria-label="Image width percentage"
              onChange={(e) => updateAttributes({ width: `${e.target.value}%` })}
              style={{
                background: `linear-gradient(to right, #059669 0%, #65A30D ${numericWidth}%, #E2E8F0 ${numericWidth}%, #E2E8F0 100%)`,
              }}
              className="md-slider w-24 sm:w-28"
            />
            <span className="font-code w-11 text-right text-sm font-bold tabular-nums text-[#0F172A]">
              {numericWidth}%
            </span>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={showCaptions}
            onClick={() => updateAttributes({ showCaptions: !showCaptions })}
            className="group/switch inline-flex shrink-0 cursor-pointer items-center gap-2.5 whitespace-nowrap bg-transparent p-0 text-[15px] font-semibold text-[#0F172A] select-none focus:outline-none"
          >
            <span
              className={`relative inline-flex h-7 w-[54px] shrink-0 items-center rounded-full shadow-inner transition-colors duration-200 ${
                showCaptions
                  ? 'bg-gradient-to-b from-[#10B981] to-[#059669] ring-1 ring-[#047857]/40'
                  : 'bg-[#CBD5E1] ring-1 ring-[#94A3B8]/40'
              }`}
            >
              <span
                className={`inline-block h-[22px] w-[22px] transform rounded-full bg-white shadow-[0_2px_4px_rgba(15,23,42,0.22)] transition-transform duration-200 group-hover/switch:scale-105 ${
                  showCaptions ? 'translate-x-[29px]' : 'translate-x-[3px]'
                }`}
              />
            </span>
            <span className="transition-colors group-hover/switch:text-[#065F46]">
              Captions
            </span>
          </button>

          <CustomTooltip label="Remove Image Grid">
            <button
              type="button"
              aria-label="Remove Image Grid"
              onClick={deleteNode}
              className="section-delete-btn shrink-0"
            >
              <Trash2 className="h-[22px] w-[22px]" />
            </button>
          </CustomTooltip>
        </div>
      </div>

      {/* Multi-Grid Image Slots */}
      <div
        className={`grid gap-4 ${
          layout === '1-col'
            ? 'grid-cols-1'
            : layout === '3-col'
              ? 'grid-cols-1 md:grid-cols-3'
              : 'grid-cols-1 md:grid-cols-2'
        }`}
      >
        {slots.map((slot, idx) => {
          const trimmedSrc = slot.src.trim();
          const cachedRepoPreview = trimmedSrc ? getLocalPreview(trimmedSrc) : undefined;
          const isExternalUrl = /^https?:\/\//i.test(trimmedSrc);
          const isRelativePath = !isExternalUrl && trimmedSrc.length > 0;
          const displaySrc =
            localPreviews[slot.id] ||
            cachedRepoPreview ||
            (isExternalUrl ? trimmedSrc : '');
          const isDraggingHere = draggingSlotId === slot.id;

          return (
            <div
              key={slot.id}
              className="squircle flex flex-col gap-3 border border-[#CBD5E1] bg-white p-3.5"
            >
              <input
                ref={(el) => {
                  fileInputsRef.current[slot.id] = el;
                }}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleLocalFile(slot.id, file);
                  e.target.value = '';
                }}
                className="hidden"
              />

              {/* Larger Preview Area */}
              <div
                onClick={() => fileInputsRef.current[slot.id]?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDraggingSlotId(slot.id);
                }}
                onDragLeave={() => setDraggingSlotId(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDraggingSlotId(null);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleLocalFile(slot.id, file);
                }}
                className={`group/img relative flex h-52 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl transition ${
                  displaySrc
                    ? 'bg-[#F8FCFA]'
                    : isDraggingHere
                      ? 'border-2 border-dashed border-[#059669] bg-[#ECFDF5]'
                      : 'border-2 border-dashed border-[#B7DEC9] bg-[#F8FCFA] hover:border-[#10B981]'
                }`}
              >
                {displaySrc ? (
                  failedUrls[slot.id] === displaySrc ? (
                    <div className="px-4 text-center">
                      <ImageIcon className="mx-auto mb-2 h-7 w-7 text-[#DC2626]" />
                      <p className="text-sm font-semibold text-[#DC2626]">
                        Could not preview this image URL
                      </p>
                      <p className="mt-1 text-xs text-[#527362]">
                        Use a direct public image link or click to drop a local file
                      </p>
                    </div>
                  ) : (
                    <>
                      <img
                        src={displaySrc}
                        alt={slot.caption || `Image ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedUrls((prev) => ({ ...prev, [slot.id]: displaySrc }))
                        }
                        style={{ width: `${numericWidth}%` }}
                        className="mx-auto max-h-full max-w-full object-contain"
                      />
                      <div className="pointer-events-none absolute inset-0 hidden items-center justify-center bg-black/25 backdrop-blur-[1px] group-hover/img:flex">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#10B981] bg-white/95 px-3.5 py-2 text-xs font-semibold text-[#064E3B] shadow-lg">
                          <Upload className="h-4 w-4 text-[#059669]" />
                          <span>Drop or click to change preview</span>
                        </span>
                      </div>
                    </>
                  )
                ) : (
                  <div className="px-4 text-center">
                    <ImageIcon className="mx-auto mb-2 h-8 w-8 text-[#059669]" />
                    <p className="text-base font-semibold text-[#0F172A]">
                      {isRelativePath ? trimmedSrc : IMAGE_PLACEHOLDER_TEXT}
                    </p>
                    <p className="mt-1 text-xs text-[#475569]">
                      {isRelativePath
                        ? gh.selectedRepo
                          ? 'Syncing image from connected repo or drop local file'
                          : 'Relative repo path set (connect GitHub repo above or drop file)'
                        : 'Drop image to preview, or pick from connected repo below'}
                    </p>
                  </div>
                )}
              </div>

              {/* Cursor-Safe URL Input + Matching-Height Repo Image Picker */}
              <div className="flex items-stretch gap-2">
                <div className="relative flex-1">
                  <CursorSafeInput
                    value={slot.src}
                    transformOnPasteOrBlur={extractCleanMediaUrl}
                    onChangeValue={(nextVal) => {
                      setFailedUrls((prev) => {
                        const next = { ...prev };
                        delete next[slot.id];
                        return next;
                      });
                      updateSlot(slot.id, { src: nextVal });
                    }}
                    placeholder="Image URL, ![alt](url), or ./assets/screen.png"
                    className={`${slotInputCls} ${slot.src ? 'pr-9' : ''}`}
                  />
                  {slot.src && (
                    <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                      <CustomTooltip label="Clear to placeholder">
                        <button
                          type="button"
                          onClick={() => {
                            setLocalPreviews((prev) => {
                              const next = { ...prev };
                              delete next[slot.id];
                              return next;
                            });
                            updateSlot(slot.id, { src: '' });
                          }}
                          className="rounded p-0.5 text-[#64748B] hover:text-[#DC2626]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </CustomTooltip>
                    </div>
                  )}
                </div>

                {gh.selectedRepo && (
                  <CustomTooltip label={`Pick or upload image in ${gh.selectedRepo.full_name}`}>
                    <button
                      type="button"
                      onClick={() => setPickerSlotId(slot.id)}
                      className="squircle-sm inline-flex h-11 shrink-0 items-center gap-1.5 border border-[#CBD5E1] bg-white px-3.5 text-sm font-semibold text-[#065F46] transition hover:border-[#10B981] hover:bg-[#ECFDF5]"
                    >
                      <Images className="h-4 w-4 text-[#059669]" />
                      Repo
                    </button>
                  </CustomTooltip>
                )}
              </div>

              {showCaptions && (
                <CursorSafeInput
                  value={slot.caption}
                  onChangeValue={(nextCap) => updateSlot(slot.id, { caption: nextCap })}
                  placeholder="Caption (placed below image)"
                  className={slotInputCls}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Note Box */}
      <div className="squircle-sm mt-4 flex items-start gap-2.5 border border-[#E2E8F0] bg-white px-4 py-3 text-sm leading-relaxed text-[#334155]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
        <span>
          <strong>Note:</strong> Local dropped files are for <strong>initial preview only</strong>. Connect your GitHub repo above and use <strong>Repo</strong> to upload directly into any folder, or paste an image URL / relative path like <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-semibold text-[#047857]">./assets/image.png</code>.
        </span>
      </div>

      <RepoImagePickerModal
        open={pickerSlotId !== null}
        onClose={() => setPickerSlotId(null)}
        onSelect={(relPath) => {
          if (pickerSlotId) {
            setFailedUrls((prev) => {
              const next = { ...prev };
              delete next[pickerSlotId];
              return next;
            });
            updateSlot(pickerSlotId, { src: relPath });
          }
        }}
      />
    </NodeViewWrapper>
  );
};

export const ImageGridExtension = Node.create({
  name: 'imageGrid',
  group: 'block',
  atom: true,
  draggable: false,

  addAttributes() {
    return {
      layout: {
        default: '2-col',
        parseHTML: (el) => el.getAttribute('data-layout') || '2-col',
      },
      mode: {
        default: 'html-table',
        parseHTML: (el) => el.getAttribute('data-mode') || 'html-table',
      },
      align: {
        default: 'center',
        parseHTML: (el) => el.getAttribute('data-align') || 'center',
      },
      width: {
        default: '100%',
        parseHTML: (el) => el.getAttribute('data-width') || '100%',
      },
      showCaptions: {
        default: true,
        parseHTML: (el) => el.getAttribute('data-captions') !== 'false',
      },
      dropReady: {
        default: false,
        parseHTML: (el) => el.getAttribute('data-drop-ready') === 'true',
      },
      slots: {
        default: () => [createEmptyImageSlot(0), createEmptyImageSlot(1)],
        parseHTML: (el) => {
          const raw = el.getAttribute('data-slots');
          if (!raw) return [createEmptyImageSlot(0), createEmptyImageSlot(1)];
          try {
            return JSON.parse(raw);
          } catch {
            return [createEmptyImageSlot(0), createEmptyImageSlot(1)];
          }
        },
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="image-grid"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'image-grid',
        'data-layout': HTMLAttributes.layout,
        'data-mode': HTMLAttributes.mode,
        'data-align': HTMLAttributes.align,
        'data-width': HTMLAttributes.width || '100%',
        'data-captions': String(HTMLAttributes.showCaptions),
        'data-drop-ready': String(Boolean(HTMLAttributes.dropReady)),
        'data-slots': JSON.stringify(HTMLAttributes.slots || []),
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageGridNodeView, {
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement | null;
        if (!target) return false;
        return Boolean(target.closest('input, textarea, select, button, label'));
      },
      ignoreMutation: () => true,
    });
  },
});
