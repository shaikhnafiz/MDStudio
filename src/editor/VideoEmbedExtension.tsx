import React, { useEffect, useMemo, useRef, useState } from 'react';
import { mergeAttributes, Node } from '@tiptap/core';
import { NodeViewProps, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  Film,
  FolderGit2,
  Info,
  Play,
  Repeat,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { RepoImagePickerModal } from '../components/RepoImagePickerModal';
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
  const align = (node.attrs.align as 'left' | 'center') || 'center';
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
    'squircle-sm w-full border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-2 text-sm text-[#18181B] placeholder:text-[#A1A1AA] transition focus:border-[#D97706] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D97706]/15';

  return (
    <NodeViewWrapper
      contentEditable={false}
      onClick={(e: React.MouseEvent) => e.stopPropagation()}
      className={`squircle my-6 border p-5 transition ${
        selected
          ? 'border-[#D97706] bg-white shadow-sm'
          : 'border-[#E4E4E7] bg-[#FAFAFA]/70'
      }`}
    >
      {/* Mode & Alignment Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => updateAttributes({ mode: 'youtube' })}
            className={`squircle-sm flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'youtube'
                ? 'bg-[#18181B] text-white'
                : 'bg-white text-[#52525B] ring-1 ring-[#E4E4E7] hover:text-[#18181B]'
            }`}
          >
            <Play className="h-3.5 w-3.5" />
            YouTube Cover
          </button>

          <button
            type="button"
            onClick={() => updateAttributes({ mode: 'autoplay' })}
            className={`squircle-sm flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'autoplay'
                ? 'bg-[#18181B] text-white'
                : 'bg-white text-[#52525B] ring-1 ring-[#E4E4E7] hover:text-[#18181B]'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" />
            Autoplay GIF / WebP
          </button>

          <button
            type="button"
            onClick={() => updateAttributes({ mode: 'github-mp4' })}
            className={`squircle-sm flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'github-mp4'
                ? 'bg-[#18181B] text-white'
                : 'bg-white text-[#52525B] ring-1 ring-[#E4E4E7] hover:text-[#18181B]'
            }`}
          >
            <Film className="h-3.5 w-3.5" />
            GitHub Video URL
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {mode !== 'github-mp4' && (
            <>
              <div className="squircle-sm flex items-center gap-0.5 bg-white p-0.5 ring-1 ring-[#E4E4E7]">
                {(['100%', '85%', '70%'] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => updateAttributes({ width: w })}
                    className={`squircle-sm px-2 py-0.5 text-xs font-semibold ${
                      width === w ? 'bg-[#FEF3C7] text-[#92400E]' : 'text-[#52525B]'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>

              <div className="squircle-sm flex items-center gap-0.5 bg-white p-0.5 ring-1 ring-[#E4E4E7]">
                <button
                  type="button"
                  onClick={() => updateAttributes({ align: 'left' })}
                  className={`squircle-sm p-1 ${
                    align === 'left' ? 'bg-[#18181B] text-white' : 'text-[#52525B]'
                  }`}
                >
                  <AlignLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateAttributes({ align: 'center' })}
                  className={`squircle-sm p-1 ${
                    align === 'center' ? 'bg-[#18181B] text-white' : 'text-[#52525B]'
                  }`}
                >
                  <AlignCenter className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          )}

          <CustomTooltip label="Remove Video Block">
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

      {/* Larger, Clean Preview Card */}
      <div className="squircle space-y-3.5 border border-[#E4E4E7] bg-white p-4">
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
          <div className="flex h-48 flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#D4D4D8] bg-[#FAFAFA] px-6 text-center">
            <Film className="mb-2 h-7 w-7 text-[#D97706]" />
            <p className="text-base font-semibold text-[#18181B]">
              GitHub Native Video Player
            </p>
            <p className="mt-1 text-sm text-[#71717A]">
              Paste a <code className="rounded bg-white px-1.5 py-0.5 ring-1 ring-[#E4E4E7]">github.com/user-attachments/assets/...</code> URL below to render GitHub&apos;s built-in video player.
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
            className={`group/vid relative flex min-h-[240px] flex-col items-center justify-center gap-3 overflow-hidden rounded-xl ${
              resolvedPreviewImg
                ? 'bg-[#FAFAFA] p-4'
                : 'border-2 border-dashed border-[#D4D4D8] bg-[#FAFAFA] px-6 text-center'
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
                  <div className="absolute inset-0 hidden items-center justify-center bg-black/45 text-xs font-semibold text-white group-hover/vid:flex">
                    <Upload className="mr-1.5 h-4 w-4" />
                    Drop or click to preview GIF / WebP
                  </div>
                )}
              </>
            ) : (
              <>
                {mode === 'autoplay' ? (
                  <Repeat className="h-8 w-8 text-[#D97706]" />
                ) : (
                  <Play className="h-8 w-8 text-[#D97706]" />
                )}
                <p className="text-base font-semibold text-[#18181B]">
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

        {/* Primary URL Inputs */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={url}
              onMouseDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              onPaste={(e) => e.stopPropagation()}
              onChange={(e) => updateAttributes({ url: extractCleanMediaUrl(e.target.value) })}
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
                  className="squircle-sm inline-flex shrink-0 items-center gap-1.5 border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-semibold text-[#18181B] shadow-2xs transition hover:border-[#D97706] hover:bg-[#FFFBEB]"
                >
                  <FolderGit2 className="h-4 w-4 text-[#D97706]" />
                  Pick from Repo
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
              <input
                type="text"
                value={coverUrl}
                onMouseDown={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                onPaste={(e) => e.stopPropagation()}
                onChange={(e) =>
                  updateAttributes({ coverUrl: extractCleanMediaUrl(e.target.value) })
                }
                placeholder="Custom cover URL (optional)"
                className={inputCls}
              />
            )}

            <input
              type="text"
              value={caption}
              onMouseDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              onPaste={(e) => e.stopPropagation()}
              onChange={(e) => updateAttributes({ caption: e.target.value })}
              placeholder="Caption below video (optional)"
              className={`${inputCls} ${mode !== 'youtube' ? 'sm:col-span-2' : ''}`}
            />
          </div>
        </div>

        {/* Custom Watch / Play Shield Section */}
        <div className="squircle-sm border border-[#E4E4E7] bg-[#FAFAFA] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#18181B]">
              <input
                type="checkbox"
                checked={showShield}
                onChange={(e) => updateAttributes({ showShield: e.target.checked })}
                className="h-4 w-4 accent-[#D97706]"
              />
              <Shield className="h-4 w-4 text-[#D97706]" />
              Add Custom Watch / Play Shield Below Video
            </label>
            {showShield && (
              <img src={shieldPreviewUrl} alt="Shield preview" className="max-h-7" />
            )}
          </div>

          {showShield && (
            <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-[#E4E4E7] pt-3 sm:grid-cols-2">
              <input
                type="text"
                value={shieldLabel}
                onMouseDown={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                onPaste={(e) => e.stopPropagation()}
                onChange={(e) => updateAttributes({ shieldLabel: e.target.value })}
                placeholder="Label (e.g. Watch)"
                className={inputCls}
              />
              <input
                type="text"
                value={shieldMessage}
                onMouseDown={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                onPaste={(e) => e.stopPropagation()}
                onChange={(e) => updateAttributes({ shieldMessage: e.target.value })}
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
      </div>

      {/* Note explaining GitHub behavior */}
      <div className="squircle-sm mt-4 flex items-start gap-2.5 border border-[#E4E4E7] bg-[#F4F4F5]/70 px-3.5 py-2.5 text-sm leading-relaxed text-[#52525B]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
        <span>
          {mode === 'autoplay'
            ? 'GitHub strips <video autoplay>, so GIF / Animated WebP gives a clean looping demo with no play button.'
            : mode === 'youtube'
              ? 'Clean clickable cover image without a YouTube play overlay, paired with your custom Watch Shield below.'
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
        default: true,
        parseHTML: (el) => el.getAttribute('data-show-shield') !== 'false',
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
