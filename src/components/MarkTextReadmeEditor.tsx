import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Editor, EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Table } from '@tiptap/extension-table';
import { TableRow } from '@tiptap/extension-table-row';
import { TableCell } from '@tiptap/extension-table-cell';
import { TableHeader } from '@tiptap/extension-table-header';
import TextAlign from '@tiptap/extension-text-align';
import Placeholder from '@tiptap/extension-placeholder';
import Link from '@tiptap/extension-link';
import {
  AlignCenter,
  AlignLeft,
  Bold,
  BookOpen,
  Check,
  Code,
  Code2,
  Columns2,
  Columns3,
  Copy,
  Download,
  Eye,
  ExternalLink,
  FileText,
  FileUp,
  Film,
  GitBranch,
  GitCommitHorizontal,
  Github,
  Globe,
  Grid2x2,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  ListTree,
  Lock,
  Minus,
  Moon,
  PenLine,
  Quote,
  Shield,
  Sun,
  Table as TableIcon,
  Type,
  X,
} from 'lucide-react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { ImageGridExtension } from '../editor/ImageGridExtension';
import { ShieldRowExtension } from '../editor/ShieldRowExtension';
import { VideoEmbedExtension } from '../editor/VideoEmbedExtension';
import { README_TEMPLATES } from '../data/presets';
import { Alignment, CodeFormat, ShieldItem } from '../types/studio';
import {
  pushReadmeToRepo,
  useGitHubRepoState,
} from '../utils/githubRepoStore';
import { createEmptyImageSlot } from '../utils/readmeBlocks';
import { createUid } from '../utils/shieldUrl';
import {
  INITIAL_README_MARKDOWN,
  markdownToTiptapHtml,
  serializeTiptapToMarkdown,
} from '../utils/tiptapMarkdown';
import { MarkdownPreview } from './MarkdownPreview';
import { CustomTooltip } from './ui/CustomTooltip';

interface MarkTextReadmeEditorProps {
  onEditorReady: (editor: Editor | null) => void;
  trayItems: ShieldItem[];
  trayAlign: Alignment;
  trayFormat: CodeFormat;
}

type ViewMode = 'write' | 'code' | 'preview';
type CodeFlavor = 'markdown' | 'html';

interface SlashCommandItem {
  id: string;
  group: 'BASIC BLOCKS' | 'HEADINGS' | 'LISTS' | 'MEDIA & SHIELDS';
  label: string;
  shortcut?: string;
  icon: React.FC<{ className?: string }>;
  action: (editor: Editor) => void;
}

const STORAGE_MD_KEY = 'mdstudio_readme_md_v2';

function isMarkdownTextFile(file: File): boolean {
  if (file.type.startsWith('image/') || file.type.startsWith('video/')) return false;
  return /\.(md|markdown|txt)$/i.test(file.name);
}

export const MarkTextReadmeEditor: React.FC<MarkTextReadmeEditorProps> = ({
  onEditorReady,
  trayItems,
  trayAlign,
  trayFormat,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('write');
  const [codeFlavor, setCodeFlavor] = useState<CodeFlavor>('markdown');
  const [previewTheme, setPreviewTheme] = useState<'light' | 'dark'>('light');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Custom inline link input popover instead of window.prompt
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkInputUrl, setLinkInputUrl] = useState('https://');
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const templateMenuRef = useRef<HTMLDivElement | null>(null);
  const outlineMenuRef = useRef<HTMLDivElement | null>(null);
  const codeEditedRef = useRef(false);
  const gh = useGitHubRepoState();
  const lastRepoSyncKeyRef = useRef<string>('');
  const loadedFromRepoRef = useRef<boolean>(false);
  const [repoReadmePromptOpen, setRepoReadmePromptOpen] = useState(false);
  const [pushModalOpen, setPushModalOpen] = useState(false);
  const [commitMessage, setCommitMessage] = useState('Update README.md via MDStudio');
  const [pushResult, setPushResult] = useState<{
    ok?: boolean;
    commitUrl?: string;
    error?: string;
  } | null>(null);

  const [markdownText, setMarkdownText] = useState<string>(() => {
    try {
      localStorage.removeItem('mdstudio_readme_md_v1');
      const saved = localStorage.getItem(STORAGE_MD_KEY);
      if (
        saved !== null &&
        saved.length < 250_000 &&
        !/[\x00-\x08\x0E-\x1F]/.test(saved.slice(0, 500))
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return INITIAL_README_MARKDOWN;
  });

  const [slashOpen, setSlashOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState('');
  const [slashIndex, setSlashIndex] = useState(0);
  const [slashPos, setSlashPos] = useState<{ top: number; left: number }>({ top: 100, left: 40 });
  const [slashRange, setSlashRange] = useState<{ from: number; to: number } | null>(null);

  const editorContainerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const slashCommands: SlashCommandItem[] = useMemo(
    () => [
      {
        id: 'paragraph',
        group: 'BASIC BLOCKS',
        label: 'Paragraph',
        shortcut: 'Ctrl+0',
        icon: Type,
        action: (ed) => ed.chain().focus().setParagraph().run(),
      },
      {
        id: 'hr',
        group: 'BASIC BLOCKS',
        label: 'Horizontal Line',
        shortcut: '---',
        icon: Minus,
        action: (ed) => ed.chain().focus().setHorizontalRule().run(),
      },
      {
        id: 'table',
        group: 'BASIC BLOCKS',
        label: 'Table (3×3)',
        icon: TableIcon,
        action: (ed) =>
          ed.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
      },
      {
        id: 'code-block',
        group: 'BASIC BLOCKS',
        label: 'Code Block',
        shortcut: '```',
        icon: Code,
        action: (ed) => ed.chain().focus().toggleCodeBlock().run(),
      },
      {
        id: 'quote',
        group: 'BASIC BLOCKS',
        label: 'Blockquote',
        shortcut: '>',
        icon: Quote,
        action: (ed) => ed.chain().focus().toggleBlockquote().run(),
      },
      {
        id: 'h1',
        group: 'HEADINGS',
        label: 'Heading 1',
        shortcut: '#',
        icon: Heading1,
        action: (ed) => ed.chain().focus().toggleHeading({ level: 1 }).run(),
      },
      {
        id: 'h2',
        group: 'HEADINGS',
        label: 'Heading 2',
        shortcut: '##',
        icon: Heading2,
        action: (ed) => ed.chain().focus().toggleHeading({ level: 2 }).run(),
      },
      {
        id: 'h3',
        group: 'HEADINGS',
        label: 'Heading 3',
        shortcut: '###',
        icon: Heading3,
        action: (ed) => ed.chain().focus().toggleHeading({ level: 3 }).run(),
      },
      {
        id: 'h4',
        group: 'HEADINGS',
        label: 'Heading 4',
        shortcut: '####',
        icon: Heading4,
        action: (ed) => ed.chain().focus().toggleHeading({ level: 4 }).run(),
      },
      {
        id: 'bullet-list',
        group: 'LISTS',
        label: 'Bullet List',
        shortcut: '-',
        icon: List,
        action: (ed) => ed.chain().focus().toggleBulletList().run(),
      },
      {
        id: 'ordered-list',
        group: 'LISTS',
        label: 'Numbered List',
        shortcut: '1.',
        icon: ListOrdered,
        action: (ed) => ed.chain().focus().toggleOrderedList().run(),
      },
      {
        id: 'img-2',
        group: 'MEDIA & SHIELDS',
        label: '2 Side-by-Side Images',
        icon: Columns2,
        action: (ed) =>
          ed
            .chain()
            .focus()
            .insertContent({
              type: 'imageGrid',
              attrs: {
                layout: '2-col',
                mode: 'html-table',
                align: 'center',
                showCaptions: true,
                slots: [createEmptyImageSlot(0), createEmptyImageSlot(1)],
              },
            })
            .run(),
      },
      {
        id: 'img-3',
        group: 'MEDIA & SHIELDS',
        label: '3-Column Image Grid',
        icon: Columns3,
        action: (ed) =>
          ed
            .chain()
            .focus()
            .insertContent({
              type: 'imageGrid',
              attrs: {
                layout: '3-col',
                mode: 'html-table',
                align: 'center',
                showCaptions: true,
                slots: [
                  createEmptyImageSlot(0),
                  createEmptyImageSlot(1),
                  createEmptyImageSlot(2),
                ],
              },
            })
            .run(),
      },
      {
        id: 'img-2x2',
        group: 'MEDIA & SHIELDS',
        label: '2×2 Image Grid',
        icon: Grid2x2,
        action: (ed) =>
          ed
            .chain()
            .focus()
            .insertContent({
              type: 'imageGrid',
              attrs: {
                layout: '2x2',
                mode: 'html-table',
                align: 'center',
                showCaptions: true,
                slots: [
                  createEmptyImageSlot(0),
                  createEmptyImageSlot(1),
                  createEmptyImageSlot(2),
                  createEmptyImageSlot(3),
                ],
              },
            })
            .run(),
      },
      {
        id: 'video-embed',
        group: 'MEDIA & SHIELDS',
        label: 'Video / Autoplay Demo',
        icon: Film,
        action: (ed) =>
          ed
            .chain()
            .focus()
            .insertContent({
              type: 'videoEmbed',
              attrs: {
                mode: 'youtube',
                url: '',
                coverUrl: '',
                width: '100%',
                align: 'center',
                caption: '',
                showShield: true,
                shieldLabel: 'Watch',
                shieldMessage: 'Demo Video',
                shieldColor: 'd98a0f',
                shieldLogo: 'youtube',
                shieldStyle: 'for-the-badge',
              },
            })
            .run(),
      },
      {
        id: 'insert-shields',
        group: 'MEDIA & SHIELDS',
        label: 'Insert Added Shields',
        icon: Shield,
        action: (ed) => {
          const valid = trayItems.filter((i) => i.kind !== 'break');
          if (valid.length === 0) return;
          ed.chain()
            .focus()
            .insertContent({
              type: 'shieldRow',
              attrs: {
                items: trayItems.map((i) => ({ ...i, id: createUid('sh') })),
                align: trayAlign,
                format: trayFormat,
              },
            })
            .run();
        },
      },
    ],
    [trayItems, trayAlign, trayFormat]
  );

  const filteredSlashCommands = useMemo(() => {
    const q = slashQuery.trim().toLowerCase();
    if (!q) return slashCommands;
    return slashCommands.filter(
      (c) => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q)
    );
  }, [slashCommands, slashQuery]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
      }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      Link.configure({
        openOnClick: false,
      }),
      Table.configure({
        resizable: false,
      }),
      TableRow,
      TableHeader,
      TableCell,
      Placeholder.configure({
        placeholder: ({ node }) =>
          node.type.name === 'heading'
            ? 'Heading...'
            : 'Write naturally, or type "/" for commands...',
      }),
      ImageGridExtension,
      VideoEmbedExtension,
      ShieldRowExtension,
    ],
    content: markdownToTiptapHtml(markdownText),
    editorProps: {
      attributes: {
        class: 'tiptap-doc',
      },
    },
    onUpdate: ({ editor: ed }) => {
      const md = serializeTiptapToMarkdown(ed.getJSON());
      setMarkdownText(md);
      try {
        localStorage.setItem(STORAGE_MD_KEY, md);
      } catch {
        // ignore
      }

      const { state } = ed;
      const { from } = state.selection;
      const $pos = state.selection.$from;
      const textBefore = $pos.parent.textBetween(0, $pos.parentOffset, undefined, '\ufffc');
      const match = textBefore.match(/(?:^|\s)\/([a-zA-Z0-9\s-]*)$/);

      if (match && $pos.parent.type.name === 'paragraph') {
        const query = match[1] || '';
        const slashOffset = textBefore.lastIndexOf('/');
        const rangeFrom = from - ($pos.parentOffset - slashOffset);
        setSlashQuery(query);
        setSlashIndex(0);
        setSlashRange({ from: rangeFrom, to: from });

        if (editorContainerRef.current) {
          const coords = ed.view.coordsAtPos(from);
          const box = editorContainerRef.current.getBoundingClientRect();
          setSlashPos({
            top: Math.max(48, coords.bottom - box.top + 6),
            left: Math.min(Math.max(16, coords.left - box.left), box.width - 280),
          });
        }
        setSlashOpen(true);
      } else {
        setSlashOpen(false);
        setSlashRange(null);
      }
    },
  });

  useEffect(() => {
    onEditorReady(editor);
    return () => onEditorReady(null);
  }, [editor, onEditorReady]);

  const executeSlashCommand = useCallback(
    (cmd: SlashCommandItem) => {
      if (!editor) return;
      if (slashRange) {
        editor.chain().focus().deleteRange(slashRange).run();
      }
      cmd.action(editor);
      setSlashOpen(false);
      setSlashRange(null);
      setSlashQuery('');
    },
    [editor, slashRange]
  );

  useEffect(() => {
    if (!slashOpen || !editor) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((i) =>
          filteredSlashCommands.length ? (i + 1) % filteredSlashCommands.length : 0
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex((i) =>
          filteredSlashCommands.length
            ? (i - 1 + filteredSlashCommands.length) % filteredSlashCommands.length
            : 0
        );
      } else if (e.key === 'Enter') {
        const chosen = filteredSlashCommands[slashIndex];
        if (chosen) {
          e.preventDefault();
          e.stopPropagation();
          executeSlashCommand(chosen);
        }
      } else if (e.key === 'Escape') {
        setSlashOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [slashOpen, editor, filteredSlashCommands, slashIndex, executeSlashCommand]);

  const generatedHtml = useMemo(() => {
    const raw = marked.parse(markdownText, { async: false }) as string;
    return DOMPurify.sanitize(raw, {
      ADD_TAGS: ['sub', 'sup', 'details', 'summary'],
      ADD_ATTR: ['align', 'width', 'height', 'target', 'rel'],
    });
  }, [markdownText]);

  const handleSwitchMode = (next: ViewMode) => {
    if (viewMode === 'code' && next === 'write' && editor && codeEditedRef.current) {
      editor.commands.setContent(markdownToTiptapHtml(markdownText));
      codeEditedRef.current = false;
    }
    if (next === 'code') {
      codeEditedRef.current = false;
    }
    setSlashOpen(false);
    setViewMode(next);
  };

  const handleCodeChange = (nextMd: string) => {
    codeEditedRef.current = true;
    setMarkdownText(nextMd);
    try {
      localStorage.setItem(STORAGE_MD_KEY, nextMd);
    } catch {
      // ignore
    }
  };

  const handleCopy = async () => {
    const content =
      viewMode === 'code' && codeFlavor === 'html' ? generatedHtml : markdownText;
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownload = () => {
    const blob = new Blob([markdownText], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = uploadedFileName || 'README.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const loadMarkdownFile = (file: File) => {
    if (!isMarkdownTextFile(file)) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = typeof ev.target?.result === 'string' ? ev.target.result : '';
      setMarkdownText(text);
      setUploadedFileName(file.name);
      try {
        localStorage.setItem(STORAGE_MD_KEY, text);
      } catch {
        // ignore
      }
      if (editor) {
        editor.commands.setContent(markdownToTiptapHtml(text));
      }
      setViewMode('write');
    };
    reader.readAsText(file);
  };

  const applyRepoReadmeContent = useCallback(
    (content: string, filePath: string, repoLabel: string) => {
      loadedFromRepoRef.current = true;
      setRepoReadmePromptOpen(false);
      setMarkdownText(content);
      setUploadedFileName(`${repoLabel}: ${filePath}`);
      try {
        localStorage.setItem(STORAGE_MD_KEY, content);
      } catch {
        // ignore
      }
      if (editor) {
        editor.commands.setContent(markdownToTiptapHtml(content));
      }
      setViewMode('write');
    },
    [editor]
  );

  // Auto-load existing README.md when a repo is selected (or prompt if user has unsaved custom edits)
  useEffect(() => {
    if (!gh.repoReadme || !editor) return;
    const syncKey = `${gh.repoReadme.repoFullName}@${gh.repoReadme.branch}`;
    if (lastRepoSyncKeyRef.current === syncKey) return;
    lastRepoSyncKeyRef.current = syncKey;

    if (!gh.repoReadme.content.trim()) {
      setRepoReadmePromptOpen(false);
      return;
    }

    const normalizedCurrent = markdownText.trim();
    const normalizedInitial = INITIAL_README_MARKDOWN.trim();
    const isUntouchedOrAlreadyRepo =
      normalizedCurrent === '' ||
      normalizedCurrent === normalizedInitial ||
      loadedFromRepoRef.current;

    if (isUntouchedOrAlreadyRepo) {
      applyRepoReadmeContent(
        gh.repoReadme.content,
        gh.repoReadme.path,
        gh.repoReadme.repoFullName
      );
    } else {
      setRepoReadmePromptOpen(true);
    }
  }, [gh.repoReadme, editor, markdownText, applyRepoReadmeContent]);

  const handleOpenPushModal = () => {
    const isCreate = !gh.repoReadme?.sha;
    const pathName = gh.repoReadme?.path || 'README.md';
    setCommitMessage(
      isCreate ? `Add ${pathName} via MDStudio` : `Update ${pathName} via MDStudio`
    );
    setPushResult(null);
    setPushModalOpen(true);
  };

  const handleConfirmPush = async (e: React.FormEvent) => {
    e.preventDefault();
    setPushResult(null);
    const res = await pushReadmeToRepo(markdownText, commitMessage);
    if (res.ok) {
      setPushResult({ ok: true, commitUrl: res.commitUrl });
    } else {
      setPushResult({ ok: false, error: res.error || 'Push failed.' });
    }
  };

  const codeLineCount = useMemo(
    () => Math.max(1, markdownText.split('\n').length),
    [markdownText]
  );

  const wordCount = useMemo(() => {
    const trimmed = markdownText.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [markdownText]);

  const headingsOutline = useMemo(() => {
    const list: { level: number; text: string; pos: number }[] = [];
    if (editor) {
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === 'heading') {
          const text = node.textContent.trim();
          if (text) {
            list.push({
              level: Number(node.attrs?.level || 1),
              text,
              pos,
            });
          }
        }
        return true;
      });
    }
    return list;
  }, [editor, markdownText]);

  const jumpToHeading = (pos: number) => {
    setOutlineOpen(false);
    if (!editor) return;
    if (viewMode !== 'write') {
      handleSwitchMode('write');
    }
    requestAnimationFrame(() => {
      try {
        editor.chain().focus().setTextSelection(pos + 1).run();
        const dom = editor.view.nodeDOM(pos);
        if (dom instanceof HTMLElement) {
          dom.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } catch {
        // ignore if position shifted
      }
    });
  };

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        templateMenuRef.current &&
        !templateMenuRef.current.contains(e.target as Node)
      ) {
        setTemplateMenuOpen(false);
      }
      if (
        outlineMenuRef.current &&
        !outlineMenuRef.current.contains(e.target as Node)
      ) {
        setOutlineOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const groupedSlash = useMemo(() => {
    const groups: Record<string, SlashCommandItem[]> = {};
    for (const item of filteredSlashCommands) {
      if (!groups[item.group]) groups[item.group] = [];
      groups[item.group].push(item);
    }
    return groups;
  }, [filteredSlashCommands]);

  return (
    <div
      ref={editorContainerRef}
      className={`relative flex min-h-[760px] flex-col rounded-2xl border bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-6px_rgba(0,0,0,0.04)] transition ${
        isDraggingFile ? 'border-[#D97706] ring-2 ring-[#D97706]/20' : 'border-[#E4E4E7]'
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        const items = Array.from(e.dataTransfer.items || []);
        const hasImage = items.some((it) => it.type.startsWith('image/'));
        if (!hasImage) setIsDraggingFile(true);
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        const file = e.dataTransfer.files?.[0];
        if (file && isMarkdownTextFile(file)) {
          loadMarkdownFile(file);
        }
      }}
    >
      {/* Top Studio Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-t-2xl border-b border-[#E4E4E7] bg-[#FAFAFA] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="squircle-sm inline-flex items-center gap-1 bg-[#F4F4F5] p-1">
            <button
              type="button"
              onClick={() => handleSwitchMode('write')}
              className={`squircle-sm flex items-center gap-1.5 px-3 py-1 text-xs font-semibold transition ${
                viewMode === 'write'
                  ? 'bg-white text-[#18181B] shadow-xs ring-1 ring-black/[0.06]'
                  : 'text-[#71717A] hover:text-[#18181B]'
              }`}
            >
              <PenLine className="h-3.5 w-3.5 text-[#D97706]" />
              Write
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('code')}
              className={`squircle-sm flex items-center gap-1.5 px-3 py-1 text-xs font-semibold transition ${
                viewMode === 'code'
                  ? 'bg-white text-[#18181B] shadow-xs ring-1 ring-black/[0.06]'
                  : 'text-[#71717A] hover:text-[#18181B]'
              }`}
            >
              <Code2 className="h-3.5 w-3.5 text-[#D97706]" />
              Code
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('preview')}
              className={`squircle-sm flex items-center gap-1.5 px-3 py-1 text-xs font-semibold transition ${
                viewMode === 'preview'
                  ? 'bg-white text-[#18181B] shadow-xs ring-1 ring-black/[0.06]'
                  : 'text-[#71717A] hover:text-[#18181B]'
              }`}
            >
              <Eye className="h-3.5 w-3.5 text-[#D97706]" />
              Preview
            </button>
          </div>

          {uploadedFileName && (
            <span className="squircle-sm bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-medium text-[#92400E]">
              {uploadedFileName}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) loadMarkdownFile(file);
              e.target.value = '';
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="squircle-sm flex items-center gap-1.5 border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-semibold text-[#18181B] shadow-2xs transition hover:border-[#D4D4D8] hover:bg-[#FAFAFA] active:scale-[0.98]"
          >
            <FileUp className="h-3.5 w-3.5 text-[#D97706]" />
            Upload .md
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="squircle-sm flex items-center gap-1.5 border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-semibold text-[#18181B] shadow-2xs transition hover:border-[#D4D4D8] hover:bg-[#FAFAFA] active:scale-[0.98]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#16A34A]" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#71717A]" />
            )}
            {copied ? 'Copied' : 'Copy'}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="squircle-sm flex items-center gap-1.5 bg-[#65A30D] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#4D7C0F] active:scale-[0.98]"
          >
            <Download className="h-3.5 w-3.5" />
            Download README.md
          </button>

          {gh.selectedRepo && (
            <button
              type="button"
              onClick={handleOpenPushModal}
              className="squircle-sm flex items-center gap-1.5 bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#27272A] active:scale-[0.98]"
            >
              <Github className="h-3.5 w-3.5 text-[#F59E0B]" />
              Push to GitHub
            </button>
          )}
        </div>
      </div>

      {/* Non-destructive Banner when Connected Repo already has a README.md */}
      {repoReadmePromptOpen && gh.repoReadme?.content && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#FDE68A] bg-[#FFFBEB] px-4 py-2 text-xs text-[#18181B]">
          <span>
            Found existing <strong>{gh.repoReadme.path}</strong> in{' '}
            <strong>{gh.repoReadme.repoFullName}</strong> ({gh.repoReadme.branch}).
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (gh.repoReadme) {
                  applyRepoReadmeContent(
                    gh.repoReadme.content,
                    gh.repoReadme.path,
                    gh.repoReadme.repoFullName
                  );
                }
              }}
              className="squircle-sm bg-[#D97706] px-3 py-1 font-semibold text-white hover:bg-[#B45309]"
            >
              Load Repo README.md
            </button>
            <button
              type="button"
              onClick={() => setRepoReadmePromptOpen(false)}
              className="rounded p-1 text-[#71717A] hover:text-[#18181B]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* GitHub-Style README File Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F4F4F5] bg-white px-4 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="squircle-sm inline-flex items-center gap-1.5 border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-0.5 font-semibold text-[#18181B]">
            <BookOpen className="h-3.5 w-3.5 text-[#D97706]" />
            <span className="font-code">{gh.repoReadme?.path || 'README.md'}</span>
          </span>

          {gh.selectedRepo ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-[#52525B]">
              {gh.selectedRepo.private ? (
                <Lock className="h-3 w-3 text-[#D97706]" />
              ) : (
                <Globe className="h-3 w-3 text-[#16A34A]" />
              )}
              <span>{gh.selectedRepo.full_name}</span>
              <span className="inline-flex items-center gap-0.5 rounded bg-[#F4F4F5] px-1.5 py-0.5 font-code text-[11px] text-[#71717A]">
                <GitBranch className="h-3 w-3" />
                {gh.selectedBranch}
              </span>
            </span>
          ) : (
            <span className="text-[#71717A]">
              GitHub README Document Canvas
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <div ref={outlineMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setOutlineOpen((o) => !o)}
              className="squircle-sm inline-flex items-center gap-1.5 border border-[#E4E4E7] bg-white px-2.5 py-1 font-medium text-[#52525B] transition hover:border-[#D4D4D8] hover:bg-[#FAFAFA] hover:text-[#18181B]"
            >
              <ListTree className="h-3.5 w-3.5 text-[#D97706]" />
              Outline ({headingsOutline.length})
            </button>

            {outlineOpen && (
              <div className="squircle absolute right-0 top-full z-40 mt-1.5 w-64 border border-[#E4E4E7] bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.14)]">
                <div className="border-b border-[#F4F4F5] px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                  Table of Contents
                </div>
                {headingsOutline.length === 0 ? (
                  <p className="px-2.5 py-3 text-xs text-[#71717A]">
                    Add H1, H2, or H3 headings to populate your outline.
                  </p>
                ) : (
                  <div className="mt-1 max-h-64 space-y-0.5 overflow-y-auto">
                    {headingsOutline.map((h, i) => (
                      <button
                        key={`${h.pos}-${i}`}
                        type="button"
                        onClick={() => jumpToHeading(h.pos)}
                        style={{ paddingLeft: `${10 + (h.level - 1) * 12}px` }}
                        className="squircle-sm flex w-full items-center gap-1.5 py-1.5 pr-2 text-left text-xs text-[#18181B] transition hover:bg-[#F4F4F5]"
                      >
                        <span className="font-code text-[10px] font-semibold text-[#D97706]">
                          H{h.level}
                        </span>
                        <span className="truncate font-medium">{h.text}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <span className="hidden font-code text-[11px] text-[#71717A] sm:inline">
            {codeLineCount} lines · {wordCount} words
          </span>
        </div>
      </div>

      {/* Formatting Strip in Write Mode */}
      {viewMode === 'write' && editor && (
        <div className="relative flex flex-wrap items-center gap-1 border-b border-[#E4E4E7] bg-[#FAFAFA]/70 px-4 py-1.5 text-sm text-[#52525B]">
          <CustomTooltip label="Bold" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleBold().run()}
              className={`rounded-md p-1.5 hover:bg-[#EFE8D5] ${
                editor.isActive('bold') ? 'bg-[#EFE8D5] text-[#1C1917]' : ''
              }`}
            >
              <Bold className="h-4 w-4" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Italic" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleItalic().run()}
              className={`rounded-md p-1.5 hover:bg-[#EFE8D5] ${
                editor.isActive('italic') ? 'bg-[#EFE8D5] text-[#1C1917]' : ''
              }`}
            >
              <Italic className="h-4 w-4" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Inline Code" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleCode().run()}
              className={`rounded-md p-1.5 hover:bg-[#F4F4F5] ${
                editor.isActive('code') ? 'bg-[#F4F4F5] text-[#18181B]' : ''
              }`}
            >
              <Code className="h-4 w-4" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Add Link" position="bottom">
            <button
              type="button"
              onClick={() => setLinkModalOpen((o) => !o)}
              className={`rounded-md p-1.5 hover:bg-[#F4F4F5] ${
                editor.isActive('link') ? 'bg-[#F4F4F5] text-[#18181B]' : ''
              }`}
            >
              <LinkIcon className="h-4 w-4" />
            </button>
          </CustomTooltip>

          {linkModalOpen && (
            <div className="absolute left-24 top-full z-40 mt-1 flex items-center gap-1.5 rounded-xl border border-[#E4E4E7] bg-white p-2 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.16)]">
              <input
                type="url"
                value={linkInputUrl}
                onChange={(e) => setLinkInputUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-56 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1 text-sm text-[#18181B] focus:border-[#D97706] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (linkInputUrl.trim()) {
                    editor.chain().focus().setLink({ href: linkInputUrl.trim() }).run();
                  }
                  setLinkModalOpen(false);
                }}
                className="rounded-lg bg-[#18181B] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#27272A]"
              >
                Apply
              </button>
              <button
                type="button"
                onClick={() => setLinkModalOpen(false)}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-[#71717A] hover:bg-[#F4F4F5]"
              >
                Cancel
              </button>
            </div>
          )}

          <span className="mx-1 h-4 w-px bg-[#E4E4E7]" />

          <CustomTooltip label="Align Left" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('left').run()}
              className={`rounded-md p-1.5 hover:bg-[#F4F4F5] ${
                editor.isActive({ textAlign: 'left' }) ? 'bg-[#F4F4F5] text-[#18181B]' : ''
              }`}
            >
              <AlignLeft className="h-4 w-4" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Align Center" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('center').run()}
              className={`rounded-md p-1.5 hover:bg-[#F4F4F5] ${
                editor.isActive({ textAlign: 'center' }) ? 'bg-[#F4F4F5] text-[#18181B]' : ''
              }`}
            >
              <AlignCenter className="h-4 w-4" />
            </button>
          </CustomTooltip>

          <span className="mx-1 h-4 w-px bg-[#E4E4E7]" />

          <button
            type="button"
            onClick={() =>
              editor
                .chain()
                .focus()
                .insertContent({
                  type: 'imageGrid',
                  attrs: {
                    layout: '2-col',
                    mode: 'html-table',
                    align: 'center',
                    showCaptions: true,
                    slots: [createEmptyImageSlot(0), createEmptyImageSlot(1)],
                  },
                })
                .run()
            }
            className="squircle-sm flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B]"
          >
            <Columns2 className="h-3.5 w-3.5 text-[#D97706]" />
            + Image Grid
          </button>

          <button
            type="button"
            onClick={() =>
              editor
                .chain()
                .focus()
                .insertContent({
                  type: 'videoEmbed',
                  attrs: {
                    mode: 'youtube',
                    url: '',
                    coverUrl: '',
                    width: '100%',
                    align: 'center',
                    caption: '',
                    showShield: true,
                    shieldLabel: 'Watch',
                    shieldMessage: 'Demo Video',
                    shieldColor: 'd98a0f',
                    shieldLogo: 'youtube',
                    shieldStyle: 'for-the-badge',
                  },
                })
                .run()
            }
            className="squircle-sm flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B]"
          >
            <Film className="h-3.5 w-3.5 text-[#D97706]" />
            + Video
          </button>

          <button
            type="button"
            onClick={() =>
              editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
            }
            className="squircle-sm flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B]"
          >
            <TableIcon className="h-3.5 w-3.5 text-[#D97706]" />
            + Table
          </button>

          {/* Templates Dropdown */}
          <div ref={templateMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setTemplateMenuOpen((o) => !o)}
              className="squircle-sm flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B]"
            >
              <FileText className="h-3.5 w-3.5 text-[#D97706]" />
              Templates
            </button>
            {templateMenuOpen && (
              <div className="squircle absolute left-0 top-full z-40 mt-1.5 w-64 border border-[#E4E4E7] bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.16)]">
                {README_TEMPLATES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setMarkdownText(t.content);
                      editor.commands.setContent(markdownToTiptapHtml(t.content));
                      setUploadedFileName(null);
                      setTemplateMenuOpen(false);
                    }}
                    className="squircle-sm flex w-full flex-col px-2.5 py-2 text-left transition hover:bg-[#F4F4F5]"
                  >
                    <span className="text-sm font-semibold text-[#18181B]">
                      {t.name}
                    </span>
                    <span className="text-xs text-[#71717A]">{t.description}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {editor.isActive('table') && (
            <div className="ml-1 flex items-center gap-1 rounded-md bg-[#F4F4F5] px-2 py-0.5 text-xs">
              <button
                type="button"
                onClick={() => editor.chain().focus().addRowAfter().run()}
                className="font-semibold hover:text-[#D97706]"
              >
                +Row
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => editor.chain().focus().addColumnAfter().run()}
                className="font-semibold hover:text-[#D97706]"
              >
                +Col
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => editor.chain().focus().deleteTable().run()}
                className="font-semibold text-[#DC2626]"
              >
                Del Table
              </button>
            </div>
          )}

          <span className="ml-auto hidden text-xs text-[#A1A1AA] sm:inline">
            Type <kbd className="rounded bg-[#F4F4F5] px-1.5 py-0.5 text-[#52525B]">/</kbd> for commands
          </span>
        </div>
      )}

      {/* WRITE MODE (Clean Uninterrupted GitHub-Width Document Canvas) */}
      {viewMode === 'write' && (
        <div
          className="flex-1 cursor-text bg-white px-5 py-7 sm:px-10 sm:py-9"
          onClick={(e) => {
            const target = e.target as HTMLElement | null;
            if (
              target?.closest(
                'input, textarea, select, button, label, [data-node-view-wrapper]'
              )
            ) {
              return;
            }
            if (editor && !editor.isFocused) {
              editor.chain().focus().run();
            }
          }}
        >
          <div className="mx-auto max-w-[880px]">
            <EditorContent editor={editor} />
          </div>
        </div>
      )}

      {/* FLOATING SLASH COMMAND MENU */}
      {viewMode === 'write' && slashOpen && filteredSlashCommands.length > 0 && (
        <div
          style={{ top: slashPos.top, left: slashPos.left }}
          className="absolute z-40 w-72 overflow-hidden rounded-xl border border-[#E4E4E7] bg-white shadow-[0_12px_32px_-8px_rgba(0,0,0,0.16)]"
        >
          <div className="border-b border-[#F4F4F5] px-3 py-2 text-xs font-medium text-[#71717A]">
            {slashQuery ? `Filter: "${slashQuery}"` : 'Search keyword or select...'}
          </div>
          <div className="max-h-72 overflow-y-auto p-1.5">
            {Object.entries(groupedSlash).map(([groupName, groupItems]) => (
              <div key={groupName} className="mb-1.5 last:mb-0">
                <div className="px-2.5 py-1 text-[11px] font-semibold tracking-wider text-[#71717A]">
                  {groupName}
                </div>
                {groupItems.map((cmd) => {
                  const globalIdx = filteredSlashCommands.findIndex((c) => c.id === cmd.id);
                  const Icon = cmd.icon;
                  const active = globalIdx === slashIndex;
                  return (
                    <button
                      key={cmd.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        executeSlashCommand(cmd);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition ${
                        active
                          ? 'bg-[#F4F4F5] text-[#18181B]'
                          : 'text-[#3F3F46] hover:bg-[#FAFAFA]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 text-[#71717A]" />
                        <span className="font-medium">{cmd.label}</span>
                      </span>
                      {cmd.shortcut && (
                        <span className="text-xs text-[#A1A1AA]">{cmd.shortcut}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CODE MODE */}
      {viewMode === 'code' && (
        <div className="flex flex-1 flex-col">
          <div className="flex items-center justify-between border-b border-[#E4E4E7] bg-[#FAFAFA] px-4 py-2">
            <div className="squircle-sm inline-flex items-center bg-[#F4F4F5] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setCodeFlavor('markdown')}
                className={`squircle-sm px-3 py-1 transition ${
                  codeFlavor === 'markdown'
                    ? 'bg-white text-[#18181B] shadow-xs ring-1 ring-black/[0.06]'
                    : 'text-[#71717A] hover:text-[#18181B]'
                }`}
              >
                Markdown (.md)
              </button>
              <button
                type="button"
                onClick={() => setCodeFlavor('html')}
                className={`squircle-sm px-3 py-1 transition ${
                  codeFlavor === 'html'
                    ? 'bg-white text-[#18181B] shadow-xs ring-1 ring-black/[0.06]'
                    : 'text-[#71717A] hover:text-[#18181B]'
                }`}
              >
                HTML
              </button>
            </div>
            <span className="text-xs text-[#71717A]">
              {codeFlavor === 'markdown'
                ? 'Editable Markdown source. Switching to Write syncs your document.'
                : 'Generated HTML output'}
            </span>
          </div>

          <div className="flex flex-1 bg-white">
            <div className="font-code select-none border-r border-[#E4E4E7] bg-[#FAFAFA] px-3 py-5 text-right text-sm leading-7 text-[#A1A1AA]">
              {Array.from(
                {
                  length:
                    codeFlavor === 'markdown'
                      ? codeLineCount
                      : Math.max(1, generatedHtml.split('\n').length),
                },
                (_, idx) => (
                  <div key={idx}>{idx + 1}</div>
                )
              )}
            </div>

            {codeFlavor === 'markdown' ? (
              <textarea
                value={markdownText}
                onChange={(e) => handleCodeChange(e.target.value)}
                spellCheck={false}
                className="font-code min-h-[600px] w-full flex-1 resize-none bg-transparent p-5 text-[15px] leading-7 text-[#18181B] focus:outline-none"
              />
            ) : (
              <textarea
                readOnly
                value={generatedHtml}
                className="font-code min-h-[600px] w-full flex-1 resize-none bg-transparent p-5 text-[15px] leading-7 text-[#18181B] focus:outline-none"
              />
            )}
          </div>
        </div>
      )}

      {/* PREVIEW MODE */}
      {viewMode === 'preview' && (
        <div className="flex flex-1 flex-col gap-3 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-[#52525B]">
              GitHub README Preview (View Only)
            </span>
            <div className="squircle-sm inline-flex items-center bg-[#F4F4F5] p-0.5">
              <button
                type="button"
                onClick={() => setPreviewTheme('light')}
                className={`squircle-sm flex items-center gap-1.5 px-3 py-1 text-xs font-semibold transition ${
                  previewTheme === 'light'
                    ? 'bg-white text-[#18181B] shadow-xs ring-1 ring-black/[0.06]'
                    : 'text-[#71717A]'
                }`}
              >
                <Sun className="h-3.5 w-3.5 text-[#D97706]" />
                Light
              </button>
              <button
                type="button"
                onClick={() => setPreviewTheme('dark')}
                className={`squircle-sm flex items-center gap-1.5 px-3 py-1 text-xs font-semibold transition ${
                  previewTheme === 'dark'
                    ? 'bg-[#18181B] text-white shadow-xs'
                    : 'text-[#71717A]'
                }`}
              >
                <Moon className="h-3.5 w-3.5 text-[#84CC16]" />
                Dark
              </button>
            </div>
          </div>

          <MarkdownPreview
            content={markdownText}
            theme={previewTheme}
            emptyMessage="Start writing in the Write tab to preview your README."
          />
        </div>
      )}

      {/* Subtle Document Footer Stats */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-2xl border-t border-[#E4E4E7] bg-[#FAFAFA] px-5 py-2 text-xs text-[#71717A]">
        <div className="flex items-center gap-3">
          <span>{wordCount} words</span>
          <span>·</span>
          <span>{codeLineCount} lines</span>
          <span>·</span>
          <span>{markdownText.length} chars</span>
        </div>
        <span>Saved locally</span>
      </div>

      {/* Commit & Push README to Connected GitHub Repo Modal */}
      {pushModalOpen && gh.selectedRepo && (
        <div
          onClick={() => setPushModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleConfirmPush}
            onClick={(e) => e.stopPropagation()}
            className="squircle w-full max-w-md space-y-4 border border-[#E4E4E7] bg-white p-5 text-sm text-[#18181B] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.2)]"
          >
            <div className="flex items-center justify-between border-b border-[#F4F4F5] pb-2.5">
              <div className="flex items-center gap-2">
                <GitCommitHorizontal className="h-5 w-5 text-[#D97706]" />
                <h2 className="font-editorial text-lg font-bold text-[#111827]">
                  Push README to GitHub
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPushModalOpen(false)}
                className="squircle-sm p-1 text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="squircle-sm space-y-1 border border-[#E4E4E7] bg-[#FAFAFA] p-3 text-xs text-[#52525B]">
              <p>
                <strong>Repository:</strong> {gh.selectedRepo.full_name} (
                {gh.selectedRepo.private ? 'Private' : 'Public'})
              </p>
              <p>
                <strong>Branch:</strong> {gh.selectedBranch}
              </p>
              <p>
                <strong>File:</strong> {gh.repoReadme?.path || 'README.md'} (
                {gh.repoReadme?.sha ? 'Update existing file' : 'Create new file'})
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3F3F46]">
                Commit Message
              </label>
              <input
                type="text"
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                placeholder="Update README.md via MDStudio"
                required
                className="squircle-sm w-full border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-sm text-[#18181B] focus:border-[#D97706] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D97706]/15"
              />
            </div>

            {pushResult?.ok && (
              <div className="squircle-sm border border-[#16A34A]/30 bg-[#F0FDF4] p-3 text-xs text-[#166534]">
                <p className="font-semibold">Committed &amp; pushed successfully!</p>
                {pushResult.commitUrl && (
                  <a
                    href={pushResult.commitUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 font-semibold underline"
                  >
                    View commit on GitHub
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}

            {pushResult?.ok === false && (
              <div className="squircle-sm border border-[#DC2626]/30 bg-[#FEF2F2] p-3 text-xs font-semibold text-[#DC2626]">
                {pushResult.error}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPushModalOpen(false)}
                className="squircle-sm border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs font-semibold text-[#52525B] hover:bg-[#F4F4F5]"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={gh.pushingReadme}
                className="squircle-sm inline-flex items-center gap-1.5 bg-[#18181B] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#27272A] disabled:opacity-60"
              >
                <GitCommitHorizontal className="h-4 w-4 text-[#F59E0B]" />
                {gh.pushingReadme ? 'Pushing...' : 'Commit & Push'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
