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
      className={`relative flex min-h-[760px] flex-col rounded-2xl border bg-[#FCF9F0] shadow-xs transition ${
        isDraggingFile ? 'border-[#D98A0F] ring-2 ring-[#F6A612]/25' : 'border-[#E6DEC8]'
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
      {/* Top Bar with Tactile 3D Buttons & Toggles (Marks 1 & 2) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-t-2xl border-b border-[#E8E0CB] bg-[#F6F1E2]/80 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="squircle inline-flex items-center gap-1 border border-[#DDD4C0] bg-[#E8E0CB] p-1 shadow-inner">
            <button
              type="button"
              onClick={() => handleSwitchMode('write')}
              className={`squircle-sm flex items-center gap-1.5 px-3 py-1.5 text-sm font-bold transition ${
                viewMode === 'write'
                  ? 'border border-[#CFC4AA] border-b-[4px] bg-gradient-to-b from-white to-[#F7F3E8] text-[#1C1917] shadow-[0_1px_0_rgba(255,255,255,0.9)_inset]'
                  : 'text-[#57534E] hover:bg-[#F7F2E4]/60 hover:text-[#1C1917]'
              }`}
            >
              <PenLine className="h-3.5 w-3.5 text-[#B4690E]" />
              Write
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('code')}
              className={`squircle-sm flex items-center gap-1.5 px-3 py-1.5 text-sm font-bold transition ${
                viewMode === 'code'
                  ? 'border border-[#CFC4AA] border-b-[4px] bg-gradient-to-b from-white to-[#F7F3E8] text-[#1C1917] shadow-[0_1px_0_rgba(255,255,255,0.9)_inset]'
                  : 'text-[#57534E] hover:bg-[#F7F2E4]/60 hover:text-[#1C1917]'
              }`}
            >
              <Code2 className="h-3.5 w-3.5 text-[#B4690E]" />
              Code
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('preview')}
              className={`squircle-sm flex items-center gap-1.5 px-3 py-1.5 text-sm font-bold transition ${
                viewMode === 'preview'
                  ? 'border border-[#CFC4AA] border-b-[4px] bg-gradient-to-b from-white to-[#F7F3E8] text-[#1C1917] shadow-[0_1px_0_rgba(255,255,255,0.9)_inset]'
                  : 'text-[#57534E] hover:bg-[#F7F2E4]/60 hover:text-[#1C1917]'
              }`}
            >
              <Eye className="h-3.5 w-3.5 text-[#B4690E]" />
              Preview
            </button>
          </div>

          {uploadedFileName && (
            <span className="squircle-sm bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-semibold text-[#90620A] ring-1 ring-[#F6A612]/40">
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
            className="squircle flex items-center gap-1.5 border border-[#CFC4AA] border-b-[4px] bg-gradient-to-b from-white to-[#F4EFE2] px-3.5 py-1.5 text-sm font-bold text-[#292524] shadow-[0_1px_0_rgba(255,255,255,0.8)_inset] transition hover:from-[#FCF9F0] hover:to-[#ECE4D1] active:translate-y-[2px] active:border-b-[2px]"
          >
            <FileUp className="h-3.5 w-3.5 text-[#B4690E]" />
            Upload .md
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="squircle flex items-center gap-1.5 border border-[#CFC4AA] border-b-[4px] bg-gradient-to-b from-white to-[#F4EFE2] px-3.5 py-1.5 text-sm font-bold text-[#292524] shadow-[0_1px_0_rgba(255,255,255,0.8)_inset] transition hover:from-[#FCF9F0] hover:to-[#ECE4D1] active:translate-y-[2px] active:border-b-[2px]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#65A30D]" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#57534E]" />
            )}
            {copied ? 'Copied' : 'Copy'}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="squircle flex items-center gap-1.5 border border-[#3F6212] border-b-[4px] bg-gradient-to-b from-[#74B816] to-[#65A30D] px-4 py-1.5 text-sm font-bold text-white shadow-[0_1px_0_rgba(255,255,255,0.35)_inset] transition hover:from-[#65A30D] hover:to-[#578E0B] active:translate-y-[2px] active:border-b-[2px]"
          >
            <Download className="h-3.5 w-3.5" />
            Download README.md
          </button>

          {gh.selectedRepo && (
            <button
              type="button"
              onClick={handleOpenPushModal}
              className="squircle flex items-center gap-1.5 border border-[#1C1917] border-b-[4px] bg-gradient-to-b from-[#292524] to-[#1C1917] px-4 py-1.5 text-sm font-bold text-[#FEF3C7] shadow-[0_1px_0_rgba(255,255,255,0.18)_inset] transition hover:from-[#1C1917] hover:to-black active:translate-y-[2px] active:border-b-[2px]"
            >
              <Github className="h-3.5 w-3.5 text-[#F6A612]" />
              Push to GitHub
            </button>
          )}
        </div>
      </div>

      {/* Non-destructive Banner when Connected Repo already has a README.md */}
      {repoReadmePromptOpen && gh.repoReadme?.content && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F6A612]/40 bg-[#FEF3C7]/70 px-4 py-2 text-xs text-[#292524]">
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
              className="squircle-sm border border-[#7A5006] bg-[#D98A0F] px-3 py-1 font-bold text-white hover:bg-[#B4690E]"
            >
              Load Repo README.md
            </button>
            <button
              type="button"
              onClick={() => setRepoReadmePromptOpen(false)}
              className="rounded p-1 text-[#78716C] hover:text-[#1C1917]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* GitHub-Style README File Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE2CE] bg-[#FAF6EA] px-4 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="squircle-sm inline-flex items-center gap-1.5 border border-[#DFD6BF] bg-[#FFFDFA] px-2.5 py-1 font-bold text-[#1C1917] shadow-2xs">
            <BookOpen className="h-3.5 w-3.5 text-[#D98A0F]" />
            <span className="font-code">{gh.repoReadme?.path || 'README.md'}</span>
          </span>

          {gh.selectedRepo ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-[#57534E]">
              {gh.selectedRepo.private ? (
                <Lock className="h-3 w-3 text-[#D98A0F]" />
              ) : (
                <Globe className="h-3 w-3 text-[#65A30D]" />
              )}
              <span>{gh.selectedRepo.full_name}</span>
              <span className="inline-flex items-center gap-0.5 rounded bg-[#EFE8D5] px-1.5 py-0.5 font-code text-[11px] text-[#78716C]">
                <GitBranch className="h-3 w-3" />
                {gh.selectedBranch}
              </span>
            </span>
          ) : (
            <span className="text-[#78716C]">
              GitHub README Document Canvas
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div ref={outlineMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setOutlineOpen((o) => !o)}
              className="squircle-sm inline-flex items-center gap-1.5 border border-[#DFD6BF] bg-white px-2.5 py-1 font-semibold text-[#57534E] transition hover:border-[#D98A0F] hover:text-[#1C1917]"
            >
              <ListTree className="h-3.5 w-3.5 text-[#B4690E]" />
              Outline ({headingsOutline.length})
            </button>

            {outlineOpen && (
              <div className="squircle absolute right-0 top-full z-40 mt-1.5 w-64 border border-[#DFD6BF] bg-[#FCF9F0] p-1.5 shadow-xl">
                <div className="border-b border-[#EDE5D2] px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8C7A5B]">
                  Table of Contents
                </div>
                {headingsOutline.length === 0 ? (
                  <p className="px-2.5 py-3 text-xs text-[#78716C]">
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
                        className="squircle-sm flex w-full items-center gap-1.5 py-1.5 pr-2 text-left text-xs text-[#292524] transition hover:bg-[#EFE8D5]"
                      >
                        <span className="font-code text-[10px] font-bold text-[#B4690E]">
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

          <span className="hidden font-code text-[11px] text-[#8C7A5B] sm:inline">
            {codeLineCount} lines · {wordCount} words
          </span>
        </div>
      </div>

      {/* Formatting Strip in Write Mode */}
      {viewMode === 'write' && editor && (
        <div className="relative flex flex-wrap items-center gap-1 border-b border-[#EFE9D6] bg-[#FCF9F0] px-4 py-1.5 text-sm text-[#57534E]">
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
              className={`rounded-md p-1.5 hover:bg-[#EFE8D5] ${
                editor.isActive('code') ? 'bg-[#EFE8D5] text-[#1C1917]' : ''
              }`}
            >
              <Code className="h-4 w-4" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Add Link" position="bottom">
            <button
              type="button"
              onClick={() => setLinkModalOpen((o) => !o)}
              className={`rounded-md p-1.5 hover:bg-[#EFE8D5] ${
                editor.isActive('link') ? 'bg-[#EFE8D5] text-[#1C1917]' : ''
              }`}
            >
              <LinkIcon className="h-4 w-4" />
            </button>
          </CustomTooltip>

          {linkModalOpen && (
            <div className="absolute left-24 top-full z-40 mt-1 flex items-center gap-1.5 rounded-xl border border-[#DFD6BF] bg-[#FCF9F0] p-2 shadow-xl">
              <input
                type="url"
                value={linkInputUrl}
                onChange={(e) => setLinkInputUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-56 rounded-lg border border-[#DDD4C0] bg-white px-2.5 py-1 text-sm text-[#1C1917] focus:border-[#EA580C] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (linkInputUrl.trim()) {
                    editor.chain().focus().setLink({ href: linkInputUrl.trim() }).run();
                  }
                  setLinkModalOpen(false);
                }}
                className="rounded-lg bg-[#65A30D] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#4D7C0F]"
              >
                Apply
              </button>
              <button
                type="button"
                onClick={() => setLinkModalOpen(false)}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-[#78716C] hover:bg-[#EFE8D5]"
              >
                Cancel
              </button>
            </div>
          )}

          <span className="mx-1 h-4 w-px bg-[#E6DEC8]" />

          <CustomTooltip label="Align Left" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('left').run()}
              className={`rounded-md p-1.5 hover:bg-[#EFE8D5] ${
                editor.isActive({ textAlign: 'left' }) ? 'bg-[#EFE8D5] text-[#1C1917]' : ''
              }`}
            >
              <AlignLeft className="h-4 w-4" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Align Center" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('center').run()}
              className={`rounded-md p-1.5 hover:bg-[#EFE8D5] ${
                editor.isActive({ textAlign: 'center' }) ? 'bg-[#EFE8D5] text-[#1C1917]' : ''
              }`}
            >
              <AlignCenter className="h-4 w-4" />
            </button>
          </CustomTooltip>

          <span className="mx-1 h-4 w-px bg-[#E6DEC8]" />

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
            className="squircle-sm flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#57534E] hover:bg-[#EFE8D5] hover:text-[#1C1917]"
          >
            <Columns2 className="h-3.5 w-3.5 text-[#B4690E]" />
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
            className="squircle-sm flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#57534E] hover:bg-[#EFE8D5] hover:text-[#1C1917]"
          >
            <Film className="h-3.5 w-3.5 text-[#B4690E]" />
            + Video
          </button>

          <button
            type="button"
            onClick={() =>
              editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
            }
            className="squircle-sm flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#57534E] hover:bg-[#EFE8D5] hover:text-[#1C1917]"
          >
            <TableIcon className="h-3.5 w-3.5 text-[#B4690E]" />
            + Table
          </button>

          {/* Templates Dropdown */}
          <div ref={templateMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setTemplateMenuOpen((o) => !o)}
              className="squircle-sm flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#57534E] hover:bg-[#EFE8D5] hover:text-[#1C1917]"
            >
              <FileText className="h-3.5 w-3.5 text-[#B4690E]" />
              Templates
            </button>
            {templateMenuOpen && (
              <div className="squircle absolute left-0 top-full z-40 mt-1.5 w-64 border border-[#DFD6BF] bg-[#FCF9F0] p-1.5 shadow-xl">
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
                    className="squircle-sm flex w-full flex-col px-2.5 py-2 text-left transition hover:bg-[#EFE8D5]"
                  >
                    <span className="text-sm font-semibold text-[#1C1917]">
                      {t.name}
                    </span>
                    <span className="text-xs text-[#78716C]">{t.description}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {editor.isActive('table') && (
            <div className="ml-1 flex items-center gap-1 rounded-md bg-[#F3EDE0] px-2 py-0.5 text-xs">
              <button
                type="button"
                onClick={() => editor.chain().focus().addRowAfter().run()}
                className="font-semibold hover:text-[#EA580C]"
              >
                +Row
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => editor.chain().focus().addColumnAfter().run()}
                className="font-semibold hover:text-[#EA580C]"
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

          <span className="ml-auto hidden text-xs text-[#A8A29E] sm:inline">
            Type <kbd className="rounded bg-[#EFE8D5] px-1.5 py-0.5 text-[#57534E]">/</kbd> for commands
          </span>
        </div>
      )}

      {/* WRITE MODE (GitHub README Paper Sheet) */}
      {viewMode === 'write' && (
        <div
          className="flex-1 cursor-text bg-[#F6F1E2]/45 px-4 py-6 sm:px-8 sm:py-8"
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
          <div className="squircle mx-auto max-w-[920px] border border-[#E6DEC8] bg-[#FFFDFA] px-6 py-7 shadow-[0_2px_10px_rgba(28,25,23,0.04)] sm:px-10 sm:py-9">
            <EditorContent editor={editor} />
          </div>
        </div>
      )}

      {/* FLOATING SLASH COMMAND MENU */}
      {viewMode === 'write' && slashOpen && filteredSlashCommands.length > 0 && (
        <div
          style={{ top: slashPos.top, left: slashPos.left }}
          className="absolute z-40 w-72 overflow-hidden rounded-xl border border-[#DFD6BF] bg-[#FAF5E8] shadow-xl"
        >
          <div className="border-b border-[#EAE2CE] px-3 py-2 text-xs font-medium text-[#78716C]">
            {slashQuery ? `Filter: "${slashQuery}"` : 'Search keyword or select...'}
          </div>
          <div className="max-h-72 overflow-y-auto p-1.5">
            {Object.entries(groupedSlash).map(([groupName, groupItems]) => (
              <div key={groupName} className="mb-1.5 last:mb-0">
                <div className="px-2.5 py-1 text-[11px] font-bold tracking-wider text-[#8C8474]">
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
                          ? 'bg-[#EAE2CE] text-[#1C1917]'
                          : 'text-[#44403C] hover:bg-[#F2ECDA]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 text-[#78716C]" />
                        <span className="font-medium">{cmd.label}</span>
                      </span>
                      {cmd.shortcut && (
                        <span className="text-xs text-[#9C9484]">{cmd.shortcut}</span>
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
          <div className="flex items-center justify-between border-b border-[#EFE9D6] bg-[#FCF9F0] px-4 py-2">
            <div className="squircle inline-flex items-center border border-[#DFD6BF] bg-[#EDE6D3] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setCodeFlavor('markdown')}
                className={`squircle-sm px-3 py-1 transition ${
                  codeFlavor === 'markdown'
                    ? 'bg-[#FCF9F0] text-[#1C1917] shadow-xs'
                    : 'text-[#57534E]'
                }`}
              >
                Markdown (.md)
              </button>
              <button
                type="button"
                onClick={() => setCodeFlavor('html')}
                className={`squircle-sm px-3 py-1 transition ${
                  codeFlavor === 'html'
                    ? 'bg-[#FCF9F0] text-[#1C1917] shadow-xs'
                    : 'text-[#57534E]'
                }`}
              >
                HTML
              </button>
            </div>
            <span className="text-xs text-[#78716C]">
              {codeFlavor === 'markdown'
                ? 'Editable Markdown source. Switching to Write syncs your document.'
                : 'Generated HTML output'}
            </span>
          </div>

          <div className="flex flex-1 bg-[#FAF6EA]">
            <div className="font-code select-none border-r border-[#EAE2CE] bg-[#F5EFE0] px-3 py-5 text-right text-sm leading-7 text-[#9C9484]">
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
                className="font-code min-h-[600px] w-full flex-1 resize-none bg-transparent p-5 text-[15px] leading-7 text-[#292524] focus:outline-none"
              />
            ) : (
              <textarea
                readOnly
                value={generatedHtml}
                className="font-code min-h-[600px] w-full flex-1 resize-none bg-transparent p-5 text-[15px] leading-7 text-[#292524] focus:outline-none"
              />
            )}
          </div>
        </div>
      )}

      {/* PREVIEW MODE */}
      {viewMode === 'preview' && (
        <div className="flex flex-1 flex-col gap-3 p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#57534E]">
              GitHub README Preview (View Only)
            </span>
            <div className="squircle inline-flex items-center border border-[#DFD6BF] bg-[#EDE6D3] p-0.5">
              <button
                type="button"
                onClick={() => setPreviewTheme('light')}
                className={`squircle-sm flex items-center gap-1.5 px-3 py-1 text-xs font-bold transition ${
                  previewTheme === 'light'
                    ? 'bg-[#FCF9F0] text-[#1C1917] shadow-xs'
                    : 'text-[#57534E]'
                }`}
              >
                <Sun className="h-3.5 w-3.5 text-[#EA580C]" />
                Light
              </button>
              <button
                type="button"
                onClick={() => setPreviewTheme('dark')}
                className={`squircle-sm flex items-center gap-1.5 px-3 py-1 text-xs font-bold transition ${
                  previewTheme === 'dark'
                    ? 'bg-[#1C1917] text-white shadow-xs'
                    : 'text-[#57534E]'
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
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-2xl border-t border-[#EFE9D6] bg-[#F8F3E6]/70 px-5 py-2 text-xs text-[#78716C]">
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
            className="squircle w-full max-w-md space-y-4 border border-[#DFD6BF] bg-[#FCF9F0] p-5 text-sm text-[#292524] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#EDE5D2] pb-2.5">
              <div className="flex items-center gap-2">
                <GitCommitHorizontal className="h-5 w-5 text-[#D98A0F]" />
                <h2 className="font-editorial text-lg font-bold text-[#1C1917]">
                  Push README to GitHub
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPushModalOpen(false)}
                className="squircle-sm p-1 text-[#78716C] hover:bg-[#EFE8D5] hover:text-[#1C1917]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="squircle-sm space-y-1 border border-[#E5DEC9] bg-white p-3 text-xs text-[#57534E]">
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
              <label className="mb-1 block text-xs font-bold text-[#44403C]">
                Commit Message
              </label>
              <input
                type="text"
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                placeholder="Update README.md via MDStudio"
                required
                className="squircle-sm w-full border border-[#DDD4C0] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#D98A0F] focus:outline-none focus:ring-2 focus:ring-[#F6A612]/25"
              />
            </div>

            {pushResult?.ok && (
              <div className="squircle-sm border border-[#65A30D]/40 bg-[#ECFCCB] p-3 text-xs text-[#365314]">
                <p className="font-bold">Committed &amp; pushed successfully!</p>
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
              <div className="squircle-sm border border-[#DC2626]/40 bg-[#FEF2F2] p-3 text-xs font-semibold text-[#DC2626]">
                {pushResult.error}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPushModalOpen(false)}
                className="squircle-sm border border-[#DDD4C0] bg-white px-3.5 py-2 text-xs font-bold text-[#57534E] hover:bg-[#EFE8D5]"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={gh.pushingReadme}
                className="squircle-sm inline-flex items-center gap-1.5 border border-[#7A5006] border-b-[3px] bg-gradient-to-b from-[#F6A612] to-[#A86F0B] px-4 py-2 text-xs font-bold text-white shadow-xs hover:from-[#EB9C0B] hover:to-[#90620A] disabled:opacity-60"
              >
                <GitCommitHorizontal className="h-4 w-4" />
                {gh.pushingReadme ? 'Pushing...' : 'Commit & Push'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
