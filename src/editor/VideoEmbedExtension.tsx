import React, { useEffect, useMemo, useRef, useState } from 'react';
import { mergeAttributes, Node } from '@tiptap/core';
import { NodeViewProps, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronDown,
  Film,
  Images,
  Info,
  Play,
  Repeat,
  Shield,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import { RepoImagePickerModal } from '../components/RepoImagePickerModal';
import { CursorSafeInput } from '../components/ui/CursorSafeInput';
import { CustomColorPicker } from '../components/ui/CustomColorPicker';
import { CustomSelect, SelectOption } from '../components/ui/CustomSelect';
import { CustomTooltip } from '../components/ui/CustomTooltip';
import { SimpleIconPicker } from '../components/ui/SimpleIconPicker';
import {
  resolveRepoImagePreview,
  useGitHubRepoState,
} from '../utils/githubRepoStore';
import {
  getLocalPreview,
  registerLocalPreview,
  subscribeLocalPreviews,
} from '../utils/localPreviewStore';
import { buildShieldImageUrl } from '../utils/shieldUrl';
import { extractCleanMediaUrl, extractYouTubeId } from '../utils/tiptapMarkdown';
import { ShieldStyle } from '../types/studio';

type VideoMode = 'autoplay' | 'youtube' | 'github-mp4';

const SHIELD_STYLE_OPTIONS: SelectOption[] = [
  { value: 'for-the-badge', label: 'For The Badge' },
  { value: 'flat-square', label: 'Flat Square' },
  { value: 'flat', label: 'Flat' },
  { value: 'plastic', label: 'Plastic' },
];

const VideoEmbedNodeView: React.FC<NodeViewProps> = ({
  node,
  updateAttributes,
  deleteNode,
  selected,
}) => {
  const mode = (node.attrs.mode as VideoMode) || 'youtube';
  const url = (node.attrs.url as string) || '';
  const coverUrl = (node.attrs.coverUrl as string) || '';
  const width = (node.attrs.width as string) || '100%';
  const parsedWidth = Number.parseInt(width, 10);
  const numericWidth = Number.isFinite(parsedWidth)
    ? Math.max(1, Math.min(100, parsedWidth))
    : 100;
  const align = (node.attrs.align as 'left' | 'center' | 'right') || 'center';
  const caption = (node.attrs.caption as string) || '';

  const showShield = Boolean(node.attrs.showShield);
  const shieldLabel = (node.attrs.shieldLabel as string) ?? 'Watch';
  const shieldMessage = (node.attrs.shieldMessage as string) ?? 'Demo Video';
  const shieldColor = (node.attrs.shieldColor as string) || 'd98a0f';
  const shieldLogo = (node.attrs.shieldLogo as string) ?? 'youtube';
  const shieldStyle = (node.attrs.shieldStyle as ShieldStyle) || 'for-the-badge';

  const [localPreview, setLocalPreview] = useState<string>('');
  const [lucideTick, setLucideTick] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [shieldCustomizeOpen, setShieldCustomizeOpen] = useState(false);
  const [, setPreviewTick] = useState(0);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const gh = useGitHubRepoState();

  useEffect(() => {
    return subscribeLocalPreviews(() => setPreviewTick((t) => t + 1));
  }, []);

  useEffect(() => {
    if (!gh.selectedRepo || mode !== 'autoplay' || !url.trim()) return;
    void resolveRepoImagePreview(url);
  }, [url, mode, gh.selectedRepo, gh.selectedBranch, gh.repoImages]);

  const ytId = mode === 'youtube' ? extractYouTubeId(url) : null;
  const cachedRepoImg = url.trim() ? getLocalPreview(url.trim()) : undefined;
  const resolvedPreviewImg =
    mode === 'youtube'
      ? coverUrl.trim() ||
        (ytId ? `https://img.youtube.com/vi/${ytId}/maxresdefault.jpg` : '')
      : mode === 'autoplay'
        ? localPreview ||
          cachedRepoImg ||
          (/^https?:\/\//i.test(url.trim()) ? url.trim() : '')
        : '';

  const shieldPreviewUrl = useMemo(
    () =>
      buildShieldImageUrl({
        id: 'vid-shield',
        kind: 'static',
        title: shieldLabel || 'Watch',
        label: shieldLabel,
        message: shieldMessage || 'Demo',
        color: shieldColor,
        labelColor: '1c1917',
        style: shieldStyle,
        logo: shieldLogo,
        logoColor: 'ffffff',
      }),
    [shieldLabel, shieldMessage, shieldColor, shieldStyle, shieldLogo, lucideTick]
  );

  const handleLocalFile = (file: File) => {
    const objUrl = URL.createObjectURL(file);
    const repoPath = `./assets/${file.name}`;
    registerLocalPreview(repoPath, objUrl);
    setLocalPreview(objUrl);
    updateAttributes({ url: repoPath });
  };

  const inputCls =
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
      {/* Mode, Width, Alignment, Shield Toggle & Delete — Uniform 44px Height Row */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E2E8F0] pb-3.5 pt-0.5 select-none">
        <div className="section-toggle-track inline-flex shrink-0 items-center gap-0.5 rounded-xl p-1">
          <CustomTooltip label="YouTube Cover">
            <button
              type="button"
              onClick={() => updateAttributes({ mode: 'youtube' })}
              className={`section-toggle-btn flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold ${
                mode === 'youtube' ? 'is-active' : ''
              }`}
            >
              <Play className="h-3.5 w-3.5 shrink-0" />
              YouTube
            </button>
          </CustomTooltip>

          <CustomTooltip label="Autoplay GIF / WebP">
            <button
              type="button"
              onClick={() => updateAttributes({ mode: 'autoplay' })}
              className={`section-toggle-btn flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold ${
                mode === 'autoplay' ? 'is-active' : ''
              }`}
            >
              <Repeat className="h-3.5 w-3.5 shrink-0" />
              GIF / WebP
            </button>
          </CustomTooltip>

          <CustomTooltip label="GitHub Video URL">
            <button
              type="button"
              onClick={() => updateAttributes({ mode: 'github-mp4' })}
              className={`section-toggle-btn flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold ${
                mode === 'github-mp4' ? 'is-active' : ''
              }`}
            >
              <Film className="h-3.5 w-3.5 shrink-0" />
              GitHub Video
            </button>
          </CustomTooltip>
        </div>

        {mode !== 'github-mp4' && (
          <div className="flex shrink-0 items-center gap-2.5">
            <div className="flex h-11 shrink-0 items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3">
              <span className="text-xs font-semibold text-[#334155]">Width</span>
              <input
                type="range"
                min={1}
                max={100}
                step={1}
                value={numericWidth}
                aria-label="Video width percentage"
                onChange={(e) => updateAttributes({ width: `${e.target.value}%` })}
                style={{
                  background: `linear-gradient(to right, #059669 0%, #65A30D ${numericWidth}%, #E2E8F0 ${numericWidth}%, #E2E8F0 100%)`,
                }}
                className="md-slider w-24 sm:w-28"
              />
              <span className="font-code w-10 text-right text-xs font-bold tabular-nums text-[#0F172A]">
                {numericWidth}%
              </span>
            </div>

            <div className="section-toggle-track inline-flex shrink-0 items-center gap-0.5 rounded-xl p-1">
              <CustomTooltip label="Align Left">
                <button
                  type="button"
                  aria-label="Align Left"
                  onClick={() => updateAttributes({ align: 'left' })}
                  className={`section-toggle-btn flex h-[34px] w-8 items-center justify-center rounded-lg ${
                    align === 'left' ? 'is-active' : ''
                  }`}
                >
                  <AlignLeft className="h-4 w-4" />
                </button>
              </CustomTooltip>
              <CustomTooltip label="Align Center">
                <button
                  type="button"
                  aria-label="Align Center"
                  onClick={() => updateAttributes({ align: 'center' })}
                  className={`section-toggle-btn flex h-[34px] w-8 items-center justify-center rounded-lg ${
                    align === 'center' ? 'is-active' : ''
                  }`}
                >
                  <AlignCenter className="h-4 w-4" />
                </button>
              </CustomTooltip>
              <CustomTooltip label="Align Right">
                <button
                  type="button"
                  aria-label="Align Right"
                  onClick={() => updateAttributes({ align: 'right' })}
                  className={`section-toggle-btn flex h-[34px] w-8 items-center justify-center rounded-lg ${
                    align === 'right' ? 'is-active' : ''
                  }`}
                >
                  <AlignRight className="h-4 w-4" />
                </button>
              </CustomTooltip>
            </div>
          </div>
        )}

        <div className="flex h-11 shrink-0 items-center gap-3">
          <CustomTooltip label="Toggle Watch Shield below video">
            <button
              type="button"
              role="switch"
              aria-checked={showShield}
              aria-label="Shield"
              onClick={() => {
                const next = !showShield;
                updateAttributes({ showShield: next });
                if (!next) setShieldCustomizeOpen(false);
              }}
              className="group/switch inline-flex h-11 shrink-0 cursor-pointer flex-col items-center justify-center gap-[5px] bg-transparent p-0 select-none focus:outline-none"
            >
              <span
                className={`relative inline-flex h-[25px] w-[46px] shrink-0 items-center rounded-full shadow-inner transition-colors duration-200 ${
                  showShield
                    ? 'bg-gradient-to-b from-[#10B981] to-[#059669] ring-1 ring-[#047857]/40'
                    : 'bg-[#CBD5E1] ring-1 ring-[#94A3B8]/40'
                }`}
              >
                <span
                  className={`inline-block h-[19px] w-[19px] transform rounded-full bg-white shadow-[0_2px_4px_rgba(15,23,42,0.22)] transition-transform duration-200 group-hover/switch:scale-105 ${
                    showShield ? 'translate-x-[24px]' : 'translate-x-[3px]'
                  }`}
                />
              </span>
              <span
                className={`text-[11px] font-medium leading-[12px] transition-colors ${
                  showShield
                    ? 'text-[#059669]/80 group-hover/switch:text-[#047857]'
                    : 'text-[#64748B]/75 group-hover/switch:text-[#059669]'
                }`}
              >
                Shield
              </span>
            </button>
          </CustomTooltip>

          <span className="h-8 w-px bg-[#E2E8F0]" aria-hidden="true" />

          <CustomTooltip label="Remove Video Block">
            <button
              type="button"
              aria-label="Remove Video Block"
              onClick={deleteNode}
              className="section-delete-btn h-11 shrink-0"
            >
              <Trash2 className="h-6 w-6" />
            </button>
          </CustomTooltip>
        </div>
      </div>

      {/* Larger, Clean Preview Card */}
      <div className="squircle space-y-3.5 border border-[#D5E9DD] bg-white p-4">
        <input
          ref={fileRef}
          type="file"
          accept={mode === 'autoplay' ? 'image/gif,image/webp,image/*' : 'video/*,image/*'}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleLocalFile(f);
            e.target.value = '';
          }}
          className="hidden"
        />

        {mode === 'github-mp4' ? (
          <div className="flex h-48 flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#B7DEC9] bg-[#F8FCFA] px-6 text-center">
            <Film className="mb-2 h-8 w-8 text-[#059669]" />
            <p className="text-base font-semibold text-[#0F1F18]">
              GitHub Native Video Player
            </p>
            <p className="mt-1 text-sm text-[#527362]">
              Paste a <code className="rounded bg-white px-1.5 py-0.5 ring-1 ring-[#D5E9DD]">github.com/user-attachments/assets/...</code> URL below to render GitHub&apos;s built-in video player.
            </p>
          </div>
        ) : (
          <div
            onClick={() => mode === 'autoplay' && fileRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (mode === 'autoplay') {
                const f = e.dataTransfer.files?.[0];
                if (f) handleLocalFile(f);
              }
            }}
            className={`group/vid relative flex min-h-[240px] flex-col justify-center gap-3 overflow-hidden rounded-xl ${
              align === 'left'
                ? 'items-start'
                : align === 'right'
                  ? 'items-end'
                  : 'items-center'
            } ${
              resolvedPreviewImg
                ? 'bg-[#F8FCFA] p-4'
                : 'border-2 border-dashed border-[#B7DEC9] bg-[#F8FCFA] px-6 text-center hover:border-[#10B981]'
            } ${mode === 'autoplay' ? 'cursor-pointer' : ''}`}
          >
            {resolvedPreviewImg ? (
              <>
                <img
                  src={resolvedPreviewImg}
                  alt={caption || 'Video Demo'}
                  referrerPolicy="no-referrer"
                  style={{ width }}
                  className="max-h-72 rounded-lg object-contain"
                />
                {showShield && (
                  <img
                    src={shieldPreviewUrl}
                    alt="Watch Shield"
                    className="max-h-8"
                  />
                )}
                {mode === 'autoplay' && (
                  <div className="pointer-events-none absolute inset-0 hidden items-center justify-center bg-black/25 backdrop-blur-[1px] group-hover/vid:flex">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#10B981] bg-white/95 px-3.5 py-2 text-xs font-semibold text-[#064E3B] shadow-lg">
                      <Upload className="h-4 w-4 text-[#059669]" />
                      <span>Drop or click to preview GIF / WebP</span>
                    </span>
                  </div>
                )}
              </>
            ) : (
              <>
                {mode === 'autoplay' ? (
                  <Repeat className="h-8 w-8 text-[#059669]" />
                ) : (
                  <Play className="h-8 w-8 text-[#059669]" />
                )}
                <p className="text-base font-semibold text-[#0F1F18]">
                  {mode === 'autoplay'
                    ? 'Drop GIF / Animated WebP here or paste URL below'
                    : 'Paste a YouTube video link below (clean cover, no play button)'}
                </p>
                {showShield && (
                  <img
                    src={shieldPreviewUrl}
                    alt="Watch Shield"
                    className="mt-1 max-h-8"
                  />
                )}
              </>
            )}
          </div>
        )}

        {/* Primary URL Inputs (Cursor-Safe) */}
        <div className="space-y-2.5">
          <div className="flex items-stretch gap-2">
            <CursorSafeInput
              value={url}
              transformOnPasteOrBlur={extractCleanMediaUrl}
              onChangeValue={(nextUrl) => updateAttributes({ url: nextUrl })}
              placeholder={
                mode === 'youtube'
                  ? 'https://www.youtube.com/watch?v=... or https://youtu.be/...'
                  : mode === 'github-mp4'
                    ? 'https://github.com/user-attachments/assets/...'
                    : 'Paste GIF/WebP URL or ./assets/demo.gif'
              }
              className={`${inputCls} flex-1`}
            />

            {mode === 'autoplay' && gh.selectedRepo && (
              <CustomTooltip label={`Pick GIF / WebP from ${gh.selectedRepo.full_name}`}>
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="squircle-sm inline-flex h-11 shrink-0 items-center gap-1.5 border border-[#CBD5E1] bg-white px-3.5 text-sm font-semibold text-[#065F46] transition hover:border-[#10B981] hover:bg-[#ECFDF5]"
                >
                  <Images className="h-4 w-4 text-[#059669]" />
                  Repo
                </button>
              </CustomTooltip>
            )}
          </div>

          <RepoImagePickerModal
            open={pickerOpen}
            onClose={() => setPickerOpen(false)}
            onSelect={(relPath) => updateAttributes({ url: relPath })}
          />

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {mode === 'youtube' && (
              <CursorSafeInput
                value={coverUrl}
                transformOnPasteOrBlur={extractCleanMediaUrl}
                onChangeValue={(nextCover) => updateAttributes({ coverUrl: nextCover })}
                placeholder="Custom cover URL (optional)"
                className={inputCls}
              />
            )}

            <CursorSafeInput
              value={caption}
              onChangeValue={(nextCaption) => updateAttributes({ caption: nextCaption })}
              placeholder="Caption below video (optional)"
              className={`${inputCls} ${mode !== 'youtube' ? 'sm:col-span-2' : ''}`}
            />
          </div>
        </div>

        {/* Custom Watch / Play Shield Section (Visible only when Shield toggle in header is ON) */}
        {showShield && (
          <div className="squircle-sm border border-[#D5E9DD] bg-[#F8FCFA] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5 select-none">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F1F18]">
                  <Shield className="h-4 w-4 text-[#059669]" />
                  Watch Shield
                </span>
                <img src={shieldPreviewUrl} alt="Shield preview" className="max-h-7" />
              </div>

              <button
                type="button"
                onClick={() => setShieldCustomizeOpen((v) => !v)}
                className={`squircle-sm inline-flex select-none items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold transition ${
                  shieldCustomizeOpen
                    ? 'border-[#059669] bg-[#059669] text-white'
                    : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#10B981] hover:bg-[#ECFDF5] hover:text-[#065F46]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{shieldCustomizeOpen ? 'Hide Customize' : 'Customize Shield'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    shieldCustomizeOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            {shieldCustomizeOpen && (
              <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-[#D5E9DD] pt-3 sm:grid-cols-2">
                <CursorSafeInput
                  value={shieldLabel}
                  onChangeValue={(v) => updateAttributes({ shieldLabel: v })}
                  placeholder="Label (e.g. Watch)"
                  className={inputCls}
                />
                <CursorSafeInput
                  value={shieldMessage}
                  onChangeValue={(v) => updateAttributes({ shieldMessage: v })}
                  placeholder="Message (e.g. Demo Video)"
                  className={inputCls}
                />
                <CustomColorPicker
                  compact
                  value={shieldColor}
                  onChange={(hex) => updateAttributes({ shieldColor: hex })}
                />
                <CustomSelect
                  compact
                  value={shieldStyle}
                  options={SHIELD_STYLE_OPTIONS}
                  onChange={(v) => updateAttributes({ shieldStyle: v })}
                />
                <div className="sm:col-span-2">
                  <SimpleIconPicker
                    value={shieldLogo}
                    onChange={(slug) => updateAttributes({ shieldLogo: slug })}
                    onLucideLoaded={() => setLucideTick((t) => t + 1)}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Note explaining GitHub behavior */}
      <div className="squircle-sm mt-4 flex items-start gap-2.5 border border-[#D5E9DD] bg-[#ECFDF5]/60 px-4 py-3 text-sm leading-relaxed text-[#2E5240]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
        <span>
          {mode === 'autoplay'
            ? 'GitHub strips <video autoplay>, so GIF / Animated WebP gives a clean looping demo with no play button.'
            : mode === 'youtube'
              ? showShield
                ? 'Clean clickable cover image without a YouTube play overlay, paired with your custom Watch Shield below.'
                : 'Clean clickable cover image without a YouTube play overlay (turn on Shield above to add a Watch badge).'
              : 'GitHub automatically converts standalone github.com/user-attachments/assets/... video links into a native player.'}
        </span>
      </div>
    </NodeViewWrapper>
  );
};

export const VideoEmbedExtension = Node.create({
  name: 'videoEmbed',
  group: 'block',
  atom: true,
  draggable: false,

  addAttributes() {
    return {
      mode: {
        default: 'youtube',
        parseHTML: (el) => el.getAttribute('data-mode') || 'youtube',
      },
      url: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-url') || '',
      },
      coverUrl: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-cover-url') || '',
      },
      width: {
        default: '100%',
        parseHTML: (el) => el.getAttribute('data-width') || '100%',
      },
      align: {
        default: 'center',
        parseHTML: (el) => el.getAttribute('data-align') || 'center',
      },
      caption: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-caption') || '',
      },
      showShield: {
        default: false,
        parseHTML: (el) => el.getAttribute('data-show-shield') === 'true',
      },
      shieldLabel: {
        default: 'Watch',
        parseHTML: (el) => el.getAttribute('data-shield-label') ?? 'Watch',
      },
      shieldMessage: {
        default: 'Demo Video',
        parseHTML: (el) => el.getAttribute('data-shield-message') ?? 'Demo Video',
      },
      shieldColor: {
        default: 'd98a0f',
        parseHTML: (el) => el.getAttribute('data-shield-color') || 'd98a0f',
      },
      shieldLogo: {
        default: 'youtube',
        parseHTML: (el) => el.getAttribute('data-shield-logo') ?? 'youtube',
      },
      shieldStyle: {
        default: 'for-the-badge',
        parseHTML: (el) => el.getAttribute('data-shield-style') || 'for-the-badge',
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="video-embed"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'video-embed',
        'data-mode': HTMLAttributes.mode,
        'data-url': HTMLAttributes.url,
        'data-cover-url': HTMLAttributes.coverUrl,
        'data-width': HTMLAttributes.width,
        'data-align': HTMLAttributes.align,
        'data-caption': HTMLAttributes.caption,
        'data-show-shield': String(Boolean(HTMLAttributes.showShield)),
        'data-shield-label': HTMLAttributes.shieldLabel,
        'data-shield-message': HTMLAttributes.shieldMessage,
        'data-shield-color': HTMLAttributes.shieldColor,
        'data-shield-logo': HTMLAttributes.shieldLogo,
        'data-shield-style': HTMLAttributes.shieldStyle,
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(VideoEmbedNodeView, {
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement | null;
        if (!target) return false;
        return Boolean(target.closest('input, textarea, select, button, label'));
      },
      ignoreMutation: () => true,
    });
  },
});
