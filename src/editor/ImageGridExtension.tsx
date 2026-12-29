import React, { useEffect, useRef, useState } from 'react';
import { mergeAttributes, Node } from '@tiptap/core';
import { NodeViewProps, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import {
  Columns2,
  Columns3,
  FolderGit2,
  Grid2x2,
  Image as ImageIcon,
  Info,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { RepoImagePickerModal } from '../components/RepoImagePickerModal';
import { CustomTooltip } from '../components/ui/CustomTooltip';
import { ImageGridLayout, ImageGridMode, ImageSlot } from '../types/studio';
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
  const mode = (node.attrs.mode as ImageGridMode) || 'html-table';
  const width = (node.attrs.width as string) || '100%';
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
    'squircle-sm w-full border border-[#E5DEC9] bg-[#FAF7F2] px-3.5 py-2 text-[15px] text-[#1C1917] placeholder:text-[#A8A29E] transition focus:border-[#D98A0F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F6A612]/25';

  return (
    <NodeViewWrapper
      contentEditable={false}
      onClick={(e: React.MouseEvent) => e.stopPropagation()}
      className={`squircle my-6 border p-5 transition ${
        selected
          ? 'border-[#D98A0F] bg-white shadow-sm'
          : 'border-[#E5DEC9] bg-[#FAF7F2]/85'
      }`}
    >
      {/* Spacious Grid Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#EDE5D2] pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: '1-col', label: '1 Image', tip: '1 Full Image', icon: Square },
              { id: '2-col', label: '2-Col', tip: '2 Side-by-Side', icon: Columns2 },
              { id: '3-col', label: '3-Col', tip: '3 Columns', icon: Columns3 },
              { id: '2x2', label: '2×2', tip: '2×2 Grid', icon: Grid2x2 },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            return (
              <CustomTooltip key={opt.id} label={opt.tip}>
                <button
                  type="button"
                  onClick={() => handleLayoutChange(opt.id)}
                  className={`squircle-sm flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition ${
                    layout === opt.id
                      ? 'bg-[#D98A0F] text-white'
                      : 'bg-white text-[#57534E] ring-1 ring-[#E5DEC9] hover:text-[#1C1917]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {opt.label}
                </button>
              </CustomTooltip>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {mode === 'html-table' && (
            <div className="squircle-sm flex items-center gap-0.5 bg-white p-0.5 ring-1 ring-[#E5DEC9]">
              {(['100%', '85%', '70%', '50%'] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => updateAttributes({ width: w })}
                  className={`squircle-sm px-2 py-0.5 text-xs font-semibold ${
                    width === w ? 'bg-[#FEF3C7] text-[#90620A]' : 'text-[#57534E]'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          )}

          <div className="squircle-sm inline-flex items-center border border-[#DDD4C0] bg-[#EDE5D2] p-0.5 text-xs font-semibold">
            <CustomTooltip label="Clean HTML table with placeholder box & comments">
              <button
                type="button"
                onClick={() => updateAttributes({ mode: 'html-table' })}
                className={`squircle-sm px-2.5 py-1 transition ${
                  mode === 'html-table'
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                HTML
              </button>
            </CustomTooltip>
            <CustomTooltip label="Markdown table with DROP_IMAGE_1 markers for direct drag-drop on GitHub">
              <button
                type="button"
                onClick={() => updateAttributes({ mode: 'markdown-table' })}
                className={`squircle-sm px-2.5 py-1 transition ${
                  mode === 'markdown-table'
                    ? 'bg-white text-[#90620A] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                MD Drop
              </button>
            </CustomTooltip>
          </div>

          <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#57534E]">
            <input
              type="checkbox"
              checked={showCaptions}
              onChange={(e) => updateAttributes({ showCaptions: e.target.checked })}
              className="h-4 w-4 accent-[#D98A0F]"
            />
            Captions
          </label>

          <CustomTooltip label="Remove Image Grid">
            <button
              type="button"
              onClick={deleteNode}
              className="squircle-sm p-1.5 text-[#DC2626] hover:bg-[#FEF2F2]"
            >
              <Trash2 className="h-4 w-4" />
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
              className="squircle flex flex-col gap-3 border border-[#E5DEC9] bg-white p-3.5"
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
                    ? 'bg-[#FAF7F2]'
                    : isDraggingHere
                      ? 'border-2 border-dashed border-[#D98A0F] bg-[#FEF3C7]/40'
                      : 'border-2 border-dashed border-[#D6CFC2] bg-[#FAF7F2] hover:border-[#D98A0F]'
                }`}
              >
                {displaySrc ? (
                  failedUrls[slot.id] === displaySrc ? (
                    <div className="px-4 text-center">
                      <ImageIcon className="mx-auto mb-2 h-7 w-7 text-[#DC2626]" />
                      <p className="text-sm font-semibold text-[#DC2626]">
                        Could not preview this image URL
                      </p>
                      <p className="mt-1 text-xs text-[#78716C]">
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
                        className="max-h-full max-w-full object-contain"
                      />
                      <div className="absolute inset-0 hidden items-center justify-center bg-black/45 text-xs font-semibold text-white group-hover/img:flex">
                        <Upload className="mr-1.5 h-4 w-4" />
                        Drop or click to change preview
                      </div>
                    </>
                  )
                ) : (
                  <div className="px-4 text-center">
                    <ImageIcon className="mx-auto mb-2 h-7 w-7 text-[#D98A0F]" />
                    <p className="text-base font-semibold text-[#292524]">
                      {isRelativePath ? trimmedSrc : IMAGE_PLACEHOLDER_TEXT}
                    </p>
                    <p className="mt-1 text-xs text-[#78716C]">
                      {isRelativePath
                        ? gh.selectedRepo
                          ? 'Syncing image from connected repo or drop local file'
                          : 'Relative repo path set (connect GitHub repo above or drop file)'
                        : 'Drop image to preview, or pick from connected repo below'}
                    </p>
                  </div>
                )}
              </div>

              {/* Clean Inputs + Repo Image Picker */}
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={slot.src}
                    onMouseDown={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                    onPaste={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const cleaned = extractCleanMediaUrl(e.target.value);
                      setFailedUrls((prev) => {
                        const next = { ...prev };
                        delete next[slot.id];
                        return next;
                      });
                      updateSlot(slot.id, { src: cleaned });
                    }}
                    placeholder={
                      mode === 'markdown-table'
                        ? `Leave empty for DROP_IMAGE_${idx + 1}, or paste URL`
                        : 'Image URL, ![alt](url), or ./assets/screen.png'
                    }
                    className={`${slotInputCls} ${slot.src ? 'pr-8' : ''}`}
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
                          className="rounded p-0.5 text-[#78716C] hover:text-[#DC2626]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </CustomTooltip>
                    </div>
                  )}
                </div>

                {gh.selectedRepo && (
                  <CustomTooltip label={`Pick image from ${gh.selectedRepo.full_name}`}>
                    <button
                      type="button"
                      onClick={() => setPickerSlotId(slot.id)}
                      className="squircle-sm inline-flex shrink-0 items-center gap-1.5 border border-[#DDD4C0] border-b-[3px] bg-white px-2.5 py-2 text-xs font-bold text-[#90620A] transition hover:border-[#D98A0F] hover:bg-[#FEF3C7]/60"
                    >
                      <FolderGit2 className="h-4 w-4 text-[#D98A0F]" />
                      Repo
                    </button>
                  </CustomTooltip>
                )}
              </div>

              {showCaptions && (
                <input
                  type="text"
                  value={slot.caption}
                  onMouseDown={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                  onPaste={(e) => e.stopPropagation()}
                  onChange={(e) => updateSlot(slot.id, { caption: e.target.value })}
                  placeholder="Caption (placed below image)"
                  className={slotInputCls}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Note Box */}
      <div className="squircle-sm mt-4 flex items-start gap-2.5 border border-[#E5DEC9] bg-[#F5EFE0]/70 px-3.5 py-2.5 text-sm leading-relaxed text-[#57534E]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#B4690E]" />
        <span>
          {mode === 'markdown-table' ? (
            <>
              <strong>MD Drop Mode:</strong> In GitHub&apos;s editor, highlight <code className="rounded bg-white px-1 py-0.5 text-[#90620A]">DROP_IMAGE_1</code> and drag-drop your image directly there. (Or use <strong>HTML</strong> mode for no header row.)
            </>
          ) : (
            <>
              <strong>Note:</strong> Local dropped files are for <strong>initial preview only</strong>. If the image is saved in your repo&apos;s root <code className="rounded bg-white px-1 py-0.5 text-[#90620A]">/assets/</code> folder (e.g. <code className="rounded bg-white px-1 py-0.5 text-[#90620A]">./assets/image.png</code>), GitHub loads it automatically; otherwise re-upload/drag the image on GitHub after pushing. If you paste a real URL, no extra step is needed.
            </>
          )}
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
