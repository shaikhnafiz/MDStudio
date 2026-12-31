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
  AlignRight,
  Bold,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Code,
  Code2,
  Columns2,
  Columns3,
  Copy,
  Download,
  Eye,
  ExternalLink,
  FileText,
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
  Image as ImageIcon,
  IndentDecrease,
  IndentIncrease,
  Info,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  ListTree,
  Lock,
  Minus,
  Moon,
  Navigation,
  PenLine,
  Plus,
  Quote,
  Redo2,
  Shield,
  Strikethrough,
  Sun,
  Table as TableIcon,
  Type,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { CALLOUT_META, CalloutExtension, CalloutKind } from '../editor/CalloutExtension';
import { CollapsibleExtension } from '../editor/CollapsibleExtension';
import { ImageGridExtension } from '../editor/ImageGridExtension';
import { SectionNavbarExtension } from '../editor/SectionNavbarExtension';
import { ShieldRowExtension } from '../editor/ShieldRowExtension';
import { VideoEmbedExtension } from '../editor/VideoEmbedExtension';
import { README_TEMPLATES } from '../data/presets';
import { Alignment, AutoStackMeta, CodeFormat, ShieldItem } from '../types/studio';
import {
  pushReadmeToRepo,
  useGitHubRepoState,
} from '../utils/githubRepoStore';
import { extractHeadingNavItems } from '../utils/headingSlug';
import {
  findMissingRelativeImages,
  registerLocalAssetDrop,
} from '../utils/localPreviewStore';
import { createEmptyImageSlot } from '../utils/readmeBlocks';
import { createUid } from '../utils/shieldUrl';
import {
  INITIAL_README_MARKDOWN,
  markdownToTiptapHtml,
  serializeTiptapToMarkdown,
} from '../utils/tiptapMarkdown';
import { BlockHandleOverlay } from './BlockHandleOverlay';
import { MarkdownPreview } from './MarkdownPreview';
import {
  EditingAutoStackState,
  RepoStackDetectorModal,
} from './RepoStackDetectorModal';
import { TableFloatingControls } from './TableFloatingControls';
import { CustomTooltip } from './ui/CustomTooltip';

interface MarkTextReadmeEditorProps {
  onEditorReady: (editor: Editor | null) => void;
  trayItems: ShieldItem[];
  trayAlign: Alignment;
  trayFormat: CodeFormat;
  shieldBuilderOpen?: boolean;
  onToggleShieldBuilder?: () => void;
}

type ViewMode = 'write' | 'code' | 'preview';
type CodeFlavor = 'markdown' | 'html';

interface SlashSubItem {
  id: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  iconCls?: string;
  action: (editor: Editor) => void;
}

interface SlashCommandItem {
  id: string;
  group: 'BASIC BLOCKS' | 'HEADINGS' | 'LISTS' | 'MEDIA & SHIELDS';
  label: string;
  shortcut?: string;
  icon: React.FC<{ className?: string }>;
  action: (editor: Editor) => void;
  subItems?: SlashSubItem[];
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
  shieldBuilderOpen = false,
  onToggleShieldBuilder,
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
  const [blockStyleMenuOpen, setBlockStyleMenuOpen] = useState(false);
  const [insertMenuOpen, setInsertMenuOpen] = useState(false);
  const [insertAlertSubOpen, setInsertAlertSubOpen] = useState(false);
  const [slashAlertSubOpen, setSlashAlertSubOpen] = useState(false);
  const [slashAlertTop, setSlashAlertTop] = useState(40);
  const [stackDetectorOpen, setStackDetectorOpen] = useState(false);
  const [editingStackSection, setEditingStackSection] =
    useState<EditingAutoStackState | null>(null);
  const [tablePickerOpen, setTablePickerOpen] = useState(false);
  const [tableHover, setTableHover] = useState<{ rows: number; cols: number } | null>(null);
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [tableWithHeader, setTableWithHeader] = useState(true);
  const templateMenuRef = useRef<HTMLDivElement | null>(null);
  const outlineMenuRef = useRef<HTMLDivElement | null>(null);
  const blockStyleMenuRef = useRef<HTMLDivElement | null>(null);
  const insertMenuRef = useRef<HTMLDivElement | null>(null);
  const tableMenuRef = useRef<HTMLDivElement | null>(null);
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
    uploadedImages?: number;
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
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const [toolbarHeight, setToolbarHeight] = useState(46);
  const writeCanvasRef = useRef<HTMLDivElement | null>(null);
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
        label: 'Table',
        shortcut: '3×3',
        icon: TableIcon,
        action: (ed) =>
          ed
            .chain()
            .focus()
            .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
            .run(),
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
        id: 'callout',
        group: 'BASIC BLOCKS',
        label: 'GitHub Alert / Callout',
        icon: Info,
        action: (ed) =>
          ed
            .chain()
            .focus()
            .insertContent({
              type: 'callout',
              attrs: { kind: 'NOTE' },
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'text',
                      text: 'Useful information that users should know.',
                    },
                  ],
                },
              ],
            })
            .run(),
        subItems: (Object.keys(CALLOUT_META) as CalloutKind[]).map((k) => {
          const kMeta = CALLOUT_META[k];
          return {
            id: `callout-${k.toLowerCase()}`,
            label: kMeta.label,
            icon: kMeta.icon,
            iconCls: kMeta.textCls,
            action: (ed) =>
              ed
                .chain()
                .focus()
                .insertContent({
                  type: 'callout',
                  attrs: { kind: k },
                  content: [
                    {
                      type: 'paragraph',
                      content: [
                        {
                          type: 'text',
                          text:
                            k === 'TIP'
                              ? 'Helpful advice for doing things better or more easily.'
                              : k === 'IMPORTANT'
                                ? 'Key information users need to know to achieve their goal.'
                                : k === 'WARNING'
                                  ? 'Urgent info that needs immediate user attention to avoid problems.'
                                  : k === 'CAUTION'
                                    ? 'Advises about risks or negative outcomes of certain actions.'
                                    : 'Useful information that users should know.',
                        },
                      ],
                    },
                  ],
                })
                .run(),
          };
        }),
      },
      {
        id: 'collapsible',
        group: 'BASIC BLOCKS',
        label: 'Collapsible Section',
        shortcut: '<details>',
        icon: ChevronsUpDown,
        action: (ed) =>
          ed
            .chain()
            .focus()
            .insertContent({
              type: 'collapsible',
              attrs: { title: 'Click to expand', openByDefault: false },
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'text',
                      text: 'Hidden details, setup steps, or FAQ answer...',
                    },
                  ],
                },
              ],
            })
            .run(),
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
        id: 'img-1',
        group: 'MEDIA & SHIELDS',
        label: 'Single Image (1-Col)',
        icon: ImageIcon,
        action: (ed) =>
          ed
            .chain()
            .focus()
            .insertContent({
              type: 'imageGrid',
              attrs: {
                layout: '1-col',
                mode: 'html-table',
                align: 'center',
                showCaptions: true,
                slots: [createEmptyImageSlot(0)],
              },
            })
            .run(),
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
                showShield: false,
                shieldLabel: 'Watch',
                shieldMessage: 'Demo Video',
                shieldColor: '059669',
                shieldLogo: 'youtube',
                shieldStyle: 'for-the-badge',
              },
            })
            .run(),
      },
      {
        id: 'section-navbar',
        group: 'MEDIA & SHIELDS',
        label: 'Section Navbar (Quick Links)',
        shortcut: 'Nav',
        icon: Navigation,
        action: (ed) => {
          const items = extractHeadingNavItems(ed);
          ed.chain()
            .focus()
            .insertContent({
              type: 'sectionNavbar',
              attrs: {
                items,
                layout: 'navbar',
                align: 'center',
                separator: '·',
              },
            })
            .run();
        },
      },
      {
        id: 'auto-detect-stack',
        group: 'MEDIA & SHIELDS',
        label: 'Auto-Detect Repo Stack',
        shortcut: 'Scan',
        icon: Github,
        action: () => {
          setEditingStackSection(null);
          setStackDetectorOpen(true);
        },
      },
    ],
    []
  );

  const filteredSlashCommands = useMemo(() => {
    const q = slashQuery.trim().toLowerCase();
    if (!q) return slashCommands;
    return slashCommands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q) ||
        c.subItems?.some((sub) => sub.label.toLowerCase().includes(q))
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
      CalloutExtension,
      CollapsibleExtension,
      SectionNavbarExtension,
      ImageGridExtension,
      VideoEmbedExtension,
      ShieldRowExtension.configure({
        onEditAutoStack: (payload) => {
          setEditingStackSection(payload);
          setStackDetectorOpen(true);
        },
      }),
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
      const q = slashQuery.trim().toLowerCase();
      const matchedSub =
        q && cmd.subItems?.find((s) => s.label.toLowerCase().includes(q));
      if (matchedSub) {
        matchedSub.action(editor);
      } else {
        cmd.action(editor);
      }
      setSlashAlertSubOpen(false);
      setSlashOpen(false);
      setSlashRange(null);
      setSlashQuery('');
    },
    [editor, slashRange, slashQuery]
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

  useEffect(() => {
    if (viewMode !== 'write') {
      setToolbarHeight(0);
      return;
    }
    const el = toolbarRef.current;
    if (!el) return;
    const update = () => {
      setToolbarHeight(Math.ceil(el.getBoundingClientRect().height));
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode, editor]);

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
      setPushResult({
        ok: true,
        commitUrl: res.commitUrl,
        uploadedImages: res.uploadedImages,
      });
    } else {
      setPushResult({ ok: false, error: res.error || 'Push failed.' });
    }
  };

  const missingPushImages = useMemo(() => {
    if (!pushModalOpen || gh.loadingTree) return [];
    return findMissingRelativeImages(
      markdownText,
      gh.repoImages.map((img) => img.path),
      gh.repoReadme?.path || 'README.md'
    );
  }, [pushModalOpen, gh.loadingTree, markdownText, gh.repoImages, gh.repoReadme?.path]);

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
      if (
        tableMenuRef.current &&
        !tableMenuRef.current.contains(e.target as Node)
      ) {
        setTablePickerOpen(false);
      }
      if (
        blockStyleMenuRef.current &&
        !blockStyleMenuRef.current.contains(e.target as Node)
      ) {
        setBlockStyleMenuOpen(false);
      }
      if (
        insertMenuRef.current &&
        !insertMenuRef.current.contains(e.target as Node)
      ) {
        setInsertMenuOpen(false);
        setInsertAlertSubOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const insertCustomTable = (rows: number, cols: number) => {
    if (!editor) return;
    const safeRows = Math.max(1, Math.min(20, Math.round(rows || 1)));
    const safeCols = Math.max(1, Math.min(12, Math.round(cols || 1)));
    editor
      .chain()
      .focus()
      .insertTable({
        rows: safeRows,
        cols: safeCols,
        withHeaderRow: tableWithHeader,
      })
      .run();
    setTablePickerOpen(false);
  };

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
      className={`relative flex min-h-[760px] flex-col rounded-2xl border bg-white transition ${
        isDraggingFile ? 'border-[#10B981] ring-2 ring-[#10B981]/25' : 'border-[#CBD5E1]'
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        const items = Array.from(e.dataTransfer.items || []);
        const hasSupportedFile = items.some(
          (it) => it.kind === 'file'
        );
        if (hasSupportedFile) setIsDraggingFile(true);
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        const files = Array.from(e.dataTransfer.files || []);
        const mdFile = files.find((f) => isMarkdownTextFile(f));
        if (mdFile) {
          loadMarkdownFile(mdFile);
          return;
        }
        const imgFiles = files.filter((f) => f.type.startsWith('image/'));
        if (imgFiles.length > 0 && editor) {
          const slots = imgFiles.slice(0, 4).map((f, idx) => {
            const { relPath } = registerLocalAssetDrop(f, 'assets');
            return {
              ...createEmptyImageSlot(idx),
              src: relPath,
            };
          });
          const layout =
            slots.length === 1
              ? '1-col'
              : slots.length === 3
                ? '3-col'
                : slots.length >= 4
                  ? '2x2'
                  : '2-col';
          editor
            .chain()
            .focus()
            .insertContent({
              type: 'imageGrid',
              attrs: {
                layout,
                mode: 'html-table',
                align: 'center',
                showCaptions: true,
                slots,
              },
            })
            .run();
          setViewMode('write');
        }
      }}
    >
      {/* Top Studio Bar (Fixed-position, substantial, non-jumping actions) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
        <div
          role="tablist"
          aria-label="Editor view mode"
          className="section-toggle-track squircle-track inline-flex shrink-0 items-center gap-1 p-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'write'}
            onClick={() => handleSwitchMode('write')}
            className={`section-toggle-btn squircle-segment flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold ${
              viewMode === 'write' ? 'is-active' : ''
            }`}
          >
            <PenLine className={`h-4 w-4 ${viewMode === 'write' ? 'text-white' : 'text-[#059669]'}`} />
            Write
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'code'}
            onClick={() => handleSwitchMode('code')}
            className={`section-toggle-btn squircle-segment flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold ${
              viewMode === 'code' ? 'is-active' : ''
            }`}
          >
            <Code2 className={`h-4 w-4 ${viewMode === 'code' ? 'text-white' : 'text-[#059669]'}`} />
            Code
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'preview'}
            onClick={() => handleSwitchMode('preview')}
            className={`section-toggle-btn squircle-segment flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold ${
              viewMode === 'preview' ? 'is-active' : ''
            }`}
          >
            <Eye className={`h-4 w-4 ${viewMode === 'preview' ? 'text-white' : 'text-[#059669]'}`} />
            Preview
          </button>
        </div>

        <div className="ml-auto flex flex-wrap items-center justify-end gap-2.5">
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
          <CustomTooltip label="Upload .md" position="bottom">
            <button
              type="button"
              aria-label="Upload .md"
              onClick={() => fileInputRef.current?.click()}
              className="group inline-flex h-[42px] w-9 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[#334155] transition-all duration-150 hover:-translate-y-0.5 hover:scale-110 hover:text-[#059669] active:translate-y-0 active:scale-95 focus:outline-none"
            >
              <Upload className="h-[21px] w-[21px]" />
            </button>
          </CustomTooltip>

          <CustomTooltip label={copied ? 'Copied!' : 'Copy Markdown'} position="bottom">
            <button
              type="button"
              aria-label={copied ? 'Copied' : 'Copy Markdown'}
              onClick={handleCopy}
              className="group inline-flex h-[42px] w-9 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[#334155] transition-all duration-150 hover:-translate-y-0.5 hover:scale-110 hover:text-[#059669] active:translate-y-0 active:scale-95 focus:outline-none"
            >
              {copied ? (
                <Check className="h-[21px] w-[21px] text-[#65A30D]" />
              ) : (
                <Copy className="h-[21px] w-[21px]" />
              )}
            </button>
          </CustomTooltip>

          <button
            type="button"
            onClick={handleDownload}
            className="squircle-btn inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 bg-[#65A30D] px-4 py-2 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(77,124,15,0.22)] transition-colors hover:bg-[#4D7C0F]"
          >
            <Download className="h-4 w-4" />
            Download
          </button>

          {gh.selectedRepo && (
            <button
              type="button"
              onClick={handleOpenPushModal}
              className="squircle-btn inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 bg-[#064E3B] px-4 py-2 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(6,78,59,0.25)] transition-colors hover:bg-[#047857]"
            >
              <Github className="h-4 w-4 text-[#A3E635]" />
              Push to GitHub
            </button>
          )}
        </div>
      </div>

      {/* Non-destructive Banner when Connected Repo already has a README.md */}
      {repoReadmePromptOpen && gh.repoReadme?.content && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-sm text-[#0F1F18]">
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
              className="squircle-sm bg-[#059669] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#047857]"
            >
              Load Repo README.md
            </button>
            <button
              type="button"
              onClick={() => setRepoReadmePromptOpen(false)}
              className="rounded p-1 text-[#527362] hover:bg-white hover:text-[#0F1F18]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* GitHub-Style README File Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="squircle-sm inline-flex items-center gap-1.5 border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 font-semibold text-[#064E3B]">
            <BookOpen className="h-3.5 w-3.5 text-[#059669]" />
            <span className="font-code">{gh.repoReadme?.path || 'README.md'}</span>
          </span>

          {uploadedFileName && (
            <span className="squircle-sm bg-[#DCFCE7] px-2.5 py-1 text-xs font-semibold text-[#065F46]">
              {uploadedFileName}
            </span>
          )}

          {gh.selectedRepo ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#334155]">
              {gh.selectedRepo.private ? (
                <Lock className="h-3.5 w-3.5 text-[#059669]" />
              ) : (
                <Globe className="h-3.5 w-3.5 text-[#65A30D]" />
              )}
              <span>{gh.selectedRepo.full_name}</span>
              <span className="inline-flex items-center gap-1 rounded bg-[#F1F5F9] px-2 py-0.5 font-code text-xs text-[#334155]">
                <GitBranch className="h-3 w-3" />
                {gh.selectedBranch}
              </span>
            </span>
          ) : (
            <span className="text-xs font-medium text-[#64748B]">
              GitHub README Document Canvas
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <div ref={outlineMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setOutlineOpen((o) => !o)}
              className="squircle-sm inline-flex items-center gap-1.5 border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#10B981] hover:bg-[#ECFDF5] hover:text-[#065F46]"
            >
              <ListTree className="h-3.5 w-3.5 text-[#059669]" />
              Outline ({headingsOutline.length})
            </button>

            {outlineOpen && (
              <div className="squircle absolute right-0 top-full z-40 mt-1.5 w-68 border border-[#CFE4D8] bg-white p-2 shadow-[0_14px_34px_-8px_rgba(6,78,59,0.18)]">
                <div className="flex items-center justify-between gap-2 border-b border-[#E6F4EC] px-2.5 py-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#527362]">
                    Table of Contents
                  </span>
                  {editor && (
                    <button
                      type="button"
                      onClick={() => {
                        const items = extractHeadingNavItems(editor);
                        const firstNode = editor.state.doc.firstChild;
                        const insertPos =
                          firstNode?.type.name === 'heading'
                            ? firstNode.nodeSize
                            : 0;
                        editor
                          .chain()
                          .focus()
                          .insertContentAt(insertPos, {
                            type: 'sectionNavbar',
                            attrs: {
                              items,
                              layout: 'navbar',
                              align: 'center',
                              separator: '·',
                            },
                          })
                          .run();
                        setOutlineOpen(false);
                        if (viewMode !== 'write') handleSwitchMode('write');
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#065F46] transition hover:bg-[#DCFCE7]"
                    >
                      <Navigation className="h-3 w-3 text-[#059669]" />
                      Insert Navbar
                    </button>
                  )}
                </div>
                {headingsOutline.length === 0 ? (
                  <p className="px-2.5 py-3 text-xs text-[#527362]">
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
                        className="squircle-sm flex w-full items-center gap-2 py-2 pr-2.5 text-left text-xs text-[#0F1F18] transition hover:bg-[#ECFDF5] hover:text-[#064E3B]"
                      >
                        <span className="font-code text-[11px] font-bold text-[#059669]">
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
        </div>
      </div>

      {/* Sticky Formatting Strip in Write Mode */}
      {viewMode === 'write' && editor && (
        <div
          ref={toolbarRef}
          className="sticky top-0 z-30 flex flex-wrap items-center gap-0.5 border-b border-[#E2E8F0] bg-[#F8FAFC]/95 px-3 py-2 text-sm text-[#0F172A] shadow-xs backdrop-blur-sm"
        >
          {/* Undo / Redo */}
          <CustomTooltip label="Undo (Ctrl+Z)" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().undo().run()}
              disabled={!editor.can().undo()}
              className="rounded-lg p-1.5 transition hover:bg-[#ECFDF5] hover:text-[#064E3B] disabled:opacity-35"
            >
              <Undo2 className="h-[18px] w-[18px]" />
            </button>
          </CustomTooltip>
          <CustomTooltip label="Redo (Ctrl+Y)" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().redo().run()}
              disabled={!editor.can().redo()}
              className="rounded-lg p-1.5 transition hover:bg-[#ECFDF5] hover:text-[#064E3B] disabled:opacity-35"
            >
              <Redo2 className="h-[18px] w-[18px]" />
            </button>
          </CustomTooltip>

          <span className="mx-0.5 h-5 w-px bg-[#D5E9DD]" />

          {/* Compact Block / Heading Style Dropdown */}
          <div ref={blockStyleMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setBlockStyleMenuOpen((o) => !o)}
              className={`squircle-sm flex items-center gap-1 px-2 py-1.5 text-[13px] font-semibold transition ${
                blockStyleMenuOpen
                  ? 'bg-[#DCFCE7] text-[#065F46]'
                  : 'text-[#0F172A] hover:bg-[#ECFDF5] hover:text-[#064E3B]'
              }`}
            >
              <span>
                {editor.isActive('heading', { level: 1 })
                  ? 'H1'
                  : editor.isActive('heading', { level: 2 })
                    ? 'H2'
                    : editor.isActive('heading', { level: 3 })
                      ? 'H3'
                      : editor.isActive('heading', { level: 4 })
                        ? 'H4'
                        : editor.isActive('blockquote')
                          ? 'Quote'
                          : editor.isActive('codeBlock')
                            ? 'Code'
                            : 'Text'}
              </span>
              <ChevronDown className="h-4 w-4 text-[#527362]" />
            </button>
            {blockStyleMenuOpen && (
              <div className="squircle absolute left-0 top-full z-40 mt-1.5 w-48 border border-[#CFE4D8] bg-white p-1 shadow-[0_14px_34px_-8px_rgba(6,78,59,0.18)]">
                {[
                  {
                    label: 'Paragraph',
                    icon: Type,
                    active: editor.isActive('paragraph') && !editor.isActive('blockquote'),
                    action: () => editor.chain().focus().setParagraph().run(),
                  },
                  {
                    label: 'Heading 1',
                    icon: Heading1,
                    active: editor.isActive('heading', { level: 1 }),
                    action: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
                  },
                  {
                    label: 'Heading 2',
                    icon: Heading2,
                    active: editor.isActive('heading', { level: 2 }),
                    action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
                  },
                  {
                    label: 'Heading 3',
                    icon: Heading3,
                    active: editor.isActive('heading', { level: 3 }),
                    action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
                  },
                  {
                    label: 'Heading 4',
                    icon: Heading4,
                    active: editor.isActive('heading', { level: 4 }),
                    action: () => editor.chain().focus().toggleHeading({ level: 4 }).run(),
                  },
                  {
                    label: 'Blockquote',
                    icon: Quote,
                    active: editor.isActive('blockquote'),
                    action: () => editor.chain().focus().toggleBlockquote().run(),
                  },
                  {
                    label: 'Code Block',
                    icon: Code2,
                    active: editor.isActive('codeBlock'),
                    action: () => editor.chain().focus().toggleCodeBlock().run(),
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        item.action();
                        setBlockStyleMenuOpen(false);
                      }}
                      className={`squircle-sm flex w-full items-center justify-between px-2.5 py-1.5 text-left text-xs font-medium transition ${
                        item.active
                          ? 'bg-[#DCFCE7] font-semibold text-[#065F46]'
                          : 'text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="h-3.5 w-3.5 text-[#059669]" />
                        <span>{item.label}</span>
                      </span>
                      {item.active && <Check className="h-3.5 w-3.5 text-[#059669]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <span className="mx-0.5 h-5 w-px bg-[#D5E9DD]" />

          {/* Inline Formatting */}
          <CustomTooltip label="Bold (Ctrl+B)" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleBold().run()}
              className={`rounded-lg p-1.5 transition hover:bg-[#ECFDF5] hover:text-[#064E3B] ${
                editor.isActive('bold') ? 'bg-[#DCFCE7] text-[#065F46]' : ''
              }`}
            >
              <Bold className="h-[18px] w-[18px]" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Italic (Ctrl+I)" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleItalic().run()}
              className={`rounded-lg p-1.5 transition hover:bg-[#ECFDF5] hover:text-[#064E3B] ${
                editor.isActive('italic') ? 'bg-[#DCFCE7] text-[#065F46]' : ''
              }`}
            >
              <Italic className="h-[18px] w-[18px]" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Strikethrough" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleStrike().run()}
              className={`rounded-lg p-1.5 transition hover:bg-[#ECFDF5] hover:text-[#064E3B] ${
                editor.isActive('strike') ? 'bg-[#DCFCE7] text-[#065F46]' : ''
              }`}
            >
              <Strikethrough className="h-[18px] w-[18px]" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Inline Code" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleCode().run()}
              className={`rounded-lg p-1.5 transition hover:bg-[#ECFDF5] hover:text-[#064E3B] ${
                editor.isActive('code') ? 'bg-[#DCFCE7] text-[#065F46]' : ''
              }`}
            >
              <Code className="h-[18px] w-[18px]" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Add Link" position="bottom">
            <button
              type="button"
              onClick={() => setLinkModalOpen((o) => !o)}
              className={`rounded-lg p-1.5 transition hover:bg-[#ECFDF5] hover:text-[#064E3B] ${
                editor.isActive('link') ? 'bg-[#DCFCE7] text-[#065F46]' : ''
              }`}
            >
              <LinkIcon className="h-[18px] w-[18px]" />
            </button>
          </CustomTooltip>

          {linkModalOpen && (
            <div className="absolute left-24 top-full z-40 mt-1.5 flex items-center gap-2 rounded-xl border border-[#CFE4D8] bg-white p-2.5 shadow-[0_14px_34px_-8px_rgba(6,78,59,0.18)]">
              <input
                type="url"
                value={linkInputUrl}
                onChange={(e) => setLinkInputUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-60 rounded-lg border border-[#CFE4D8] bg-[#F8FCFA] px-3 py-1.5 text-sm text-[#0F1F18] focus:border-[#059669] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (linkInputUrl.trim()) {
                    editor.chain().focus().setLink({ href: linkInputUrl.trim() }).run();
                  }
                  setLinkModalOpen(false);
                }}
                className="rounded-lg bg-[#059669] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#047857]"
              >
                Apply
              </button>
              <button
                type="button"
                onClick={() => setLinkModalOpen(false)}
                className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#527362] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
              >
                Cancel
              </button>
            </div>
          )}

          <span className="mx-0.5 h-5 w-px bg-[#D5E9DD]" />

          {/* Alignment: Left / Center / Right */}
          <CustomTooltip label="Align Left" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('left').run()}
              className={`rounded-lg p-1.5 transition hover:bg-[#ECFDF5] hover:text-[#064E3B] ${
                editor.isActive({ textAlign: 'left' }) ? 'bg-[#DCFCE7] text-[#065F46]' : ''
              }`}
            >
              <AlignLeft className="h-[18px] w-[18px]" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Align Center" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('center').run()}
              className={`rounded-lg p-1.5 transition hover:bg-[#ECFDF5] hover:text-[#064E3B] ${
                editor.isActive({ textAlign: 'center' }) ? 'bg-[#DCFCE7] text-[#065F46]' : ''
              }`}
            >
              <AlignCenter className="h-[18px] w-[18px]" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Align Right" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('right').run()}
              className={`rounded-lg p-1.5 transition hover:bg-[#ECFDF5] hover:text-[#064E3B] ${
                editor.isActive({ textAlign: 'right' }) ? 'bg-[#DCFCE7] text-[#065F46]' : ''
              }`}
            >
              <AlignRight className="h-[18px] w-[18px]" />
            </button>
          </CustomTooltip>

          <span className="mx-0.5 h-5 w-px bg-[#D5E9DD]" />

          {/* Lists & Sub-bullet Indent/Outdent */}
          <CustomTooltip label="Bullet List" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              className={`rounded-lg p-1.5 transition hover:bg-[#ECFDF5] hover:text-[#064E3B] ${
                editor.isActive('bulletList') ? 'bg-[#DCFCE7] text-[#065F46]' : ''
              }`}
            >
              <List className="h-[18px] w-[18px]" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Numbered List" position="bottom">
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              className={`rounded-lg p-1.5 transition hover:bg-[#ECFDF5] hover:text-[#064E3B] ${
                editor.isActive('orderedList') ? 'bg-[#DCFCE7] text-[#065F46]' : ''
              }`}
            >
              <ListOrdered className="h-[18px] w-[18px]" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Sub-bullet / Indent (Tab)" position="bottom">
            <button
              type="button"
              disabled={!editor.can().sinkListItem('listItem')}
              onClick={() => editor.chain().focus().sinkListItem('listItem').run()}
              className="rounded-lg p-1.5 transition hover:bg-[#ECFDF5] hover:text-[#064E3B] disabled:opacity-35"
            >
              <IndentIncrease className="h-[18px] w-[18px]" />
            </button>
          </CustomTooltip>

          <CustomTooltip label="Outdent (Shift+Tab)" position="bottom">
            <button
              type="button"
              disabled={!editor.can().liftListItem('listItem')}
              onClick={() => editor.chain().focus().liftListItem('listItem').run()}
              className="rounded-lg p-1.5 transition hover:bg-[#ECFDF5] hover:text-[#064E3B] disabled:opacity-35"
            >
              <IndentDecrease className="h-[18px] w-[18px]" />
            </button>
          </CustomTooltip>

          <span className="mx-0.5 h-5 w-px bg-[#D5E9DD]" />

          {/* Unified + Insert Menu (Keeps Toolbar Clean) */}
          <div ref={insertMenuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setInsertMenuOpen((o) => {
                  if (o) setInsertAlertSubOpen(false);
                  return !o;
                });
              }}
              className={`squircle-sm flex items-center gap-1 px-2 py-1.5 text-[13px] font-semibold transition ${
                insertMenuOpen
                  ? 'bg-[#DCFCE7] text-[#065F46]'
                  : 'text-[#2E5240] hover:bg-[#ECFDF5] hover:text-[#064E3B]'
              }`}
            >
              <Plus className="h-4 w-4 text-[#059669]" />
              <span>Insert</span>
              <ChevronDown className="h-4 w-4 text-[#527362]" />
            </button>
            {insertMenuOpen && (
              <div className="squircle absolute left-0 top-full z-40 mt-1.5 w-56 border border-[#CFE4D8] bg-white p-1.5 shadow-[0_16px_40px_-10px_rgba(6,78,59,0.2)]">
                <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#84A393]">
                  Media &amp; Blocks
                </div>
                <button
                  type="button"
                  onClick={() => {
                    editor
                      .chain()
                      .focus()
                      .insertContent({
                        type: 'imageGrid',
                        attrs: {
                          layout: '1-col',
                          mode: 'html-table',
                          align: 'center',
                          showCaptions: true,
                          slots: [createEmptyImageSlot(0)],
                        },
                      })
                      .run();
                    setInsertMenuOpen(false);
                  }}
                  className="squircle-sm flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-[#059669]" />
                  <span>Single Image (1-Col)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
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
                      .run();
                    setInsertMenuOpen(false);
                  }}
                  className="squircle-sm flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
                >
                  <Columns2 className="h-3.5 w-3.5 text-[#059669]" />
                  <span>2-Col Image Grid</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    editor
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
                      .run();
                    setInsertMenuOpen(false);
                  }}
                  className="squircle-sm flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
                >
                  <Columns3 className="h-3.5 w-3.5 text-[#059669]" />
                  <span>3-Col Image Grid</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    editor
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
                      .run();
                    setInsertMenuOpen(false);
                  }}
                  className="squircle-sm flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
                >
                  <Grid2x2 className="h-3.5 w-3.5 text-[#059669]" />
                  <span>2×2 Image Grid</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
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
                          showShield: false,
                          shieldLabel: 'Watch',
                          shieldMessage: 'Demo Video',
                          shieldColor: '059669',
                          shieldLogo: 'youtube',
                          shieldStyle: 'for-the-badge',
                        },
                      })
                      .run();
                    setInsertMenuOpen(false);
                  }}
                  className="squircle-sm flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
                >
                  <Film className="h-3.5 w-3.5 text-[#059669]" />
                  <span>Video / Demo Embed</span>
                </button>
                <div
                  className="relative"
                  onMouseEnter={() => setInsertAlertSubOpen(true)}
                  onMouseLeave={() => setInsertAlertSubOpen(false)}
                >
                  <button
                    type="button"
                    onClick={() => setInsertAlertSubOpen((v) => !v)}
                    className="squircle-sm flex w-full items-center justify-between px-2.5 py-1.5 text-left text-xs font-medium text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
                  >
                    <span className="flex items-center gap-2">
                      <Info className="h-3.5 w-3.5 text-[#059669]" />
                      <span>GitHub Alert / Callout</span>
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 text-[#648071]" />
                  </button>

                  {insertAlertSubOpen && (
                    <div className="squircle absolute left-full top-0 z-50 ml-1 w-40 border border-[#CFE4D8] bg-white p-1 shadow-[0_14px_34px_-8px_rgba(6,78,59,0.2)]">
                      {(Object.keys(CALLOUT_META) as CalloutKind[]).map((k) => {
                        const kMeta = CALLOUT_META[k];
                        const KIcon = kMeta.icon;
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => {
                              editor
                                .chain()
                                .focus()
                                .insertContent({
                                  type: 'callout',
                                  attrs: { kind: k },
                                  content: [
                                    {
                                      type: 'paragraph',
                                      content: [
                                        {
                                          type: 'text',
                                          text:
                                            k === 'TIP'
                                              ? 'Helpful advice for doing things better or more easily.'
                                              : k === 'IMPORTANT'
                                                ? 'Key information users need to know to achieve their goal.'
                                                : k === 'WARNING'
                                                  ? 'Urgent info that needs immediate user attention to avoid problems.'
                                                  : k === 'CAUTION'
                                                    ? 'Advises about risks or negative outcomes of certain actions.'
                                                    : 'Useful information that users should know.',
                                        },
                                      ],
                                    },
                                  ],
                                })
                                .run();
                              setInsertAlertSubOpen(false);
                              setInsertMenuOpen(false);
                            }}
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
                <button
                  type="button"
                  onClick={() => {
                    editor
                      .chain()
                      .focus()
                      .insertContent({
                        type: 'collapsible',
                        attrs: { title: 'Click to expand', openByDefault: false },
                        content: [
                          {
                            type: 'paragraph',
                            content: [
                              {
                                type: 'text',
                                text: 'Hidden details, setup steps, or FAQ answer...',
                              },
                            ],
                          },
                        ],
                      })
                      .run();
                    setInsertMenuOpen(false);
                  }}
                  className="squircle-sm flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
                >
                  <ChevronsUpDown className="h-3.5 w-3.5 text-[#059669]" />
                  <span>Collapsible (&lt;details&gt;)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const items = extractHeadingNavItems(editor);
                    editor
                      .chain()
                      .focus()
                      .insertContent({
                        type: 'sectionNavbar',
                        attrs: {
                          items,
                          layout: 'navbar',
                          align: 'center',
                          separator: '·',
                        },
                      })
                      .run();
                    setInsertMenuOpen(false);
                  }}
                  className="squircle-sm flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
                >
                  <Navigation className="h-3.5 w-3.5 text-[#059669]" />
                  <span>Section Navbar (Quick Links)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    editor.chain().focus().setHorizontalRule().run();
                    setInsertMenuOpen(false);
                  }}
                  className="squircle-sm flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
                >
                  <Minus className="h-3.5 w-3.5 text-[#059669]" />
                  <span>Divider Line (---)</span>
                </button>
                {trayItems.some((i) => i.kind !== 'break') && (
                  <button
                    type="button"
                    onClick={() => {
                      editor
                        .chain()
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
                      setInsertMenuOpen(false);
                    }}
                    className="squircle-sm flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
                  >
                    <Shield className="h-3.5 w-3.5 text-[#059669]" />
                    <span>Insert Added Shields</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 1-Click Auto-Detect Repo Stack */}
          <CustomTooltip label="Auto-Detect Repo Stack Badges" position="bottom">
            <button
              type="button"
              onClick={() => {
                setEditingStackSection(null);
                setStackDetectorOpen(true);
              }}
              className="squircle-sm flex items-center gap-1.5 border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-1.5 text-[13px] font-semibold text-[#065F46] transition hover:border-[#059669] hover:bg-[#DCFCE7]"
            >
              <Github className="h-4 w-4 text-[#059669]" />
              <span>Auto Stack</span>
            </button>
          </CustomTooltip>

          {/* Custom Row × Col Table Picker */}
          <div ref={tableMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setTablePickerOpen((o) => !o)}
              className={`squircle-sm flex items-center gap-1.5 px-2 py-1.5 text-[13px] font-semibold transition ${
                tablePickerOpen
                  ? 'bg-[#DCFCE7] text-[#065F46]'
                  : 'text-[#2E5240] hover:bg-[#ECFDF5] hover:text-[#064E3B]'
              }`}
            >
              <TableIcon className="h-[17px] w-[17px] text-[#059669]" />
              + Table
            </button>

            {tablePickerOpen && (
              <div className="squircle absolute left-0 top-full z-40 mt-1.5 w-72 border border-[#CFE4D8] bg-white p-3.5 shadow-[0_16px_40px_-10px_rgba(6,78,59,0.2)]">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0F1F18]">
                    Insert Table
                  </span>
                  <span className="rounded bg-[#ECFDF5] px-2 py-0.5 font-code text-xs font-semibold text-[#065F46]">
                    {tableHover
                      ? `${tableHover.rows} × ${tableHover.cols}`
                      : `${tableRows} × ${tableCols}`}
                  </span>
                </div>

                {/* Interactive 8x8 Grid */}
                <div
                  onMouseLeave={() => setTableHover(null)}
                  className="mb-3 grid grid-cols-8 gap-1 rounded-lg border border-[#DCEBE2] bg-[#F8FCFA] p-2"
                >
                  {Array.from({ length: 64 }, (_, idx) => {
                    const r = Math.floor(idx / 8) + 1;
                    const c = (idx % 8) + 1;
                    const active = tableHover
                      ? r <= tableHover.rows && c <= tableHover.cols
                      : r <= tableRows && c <= tableCols;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onMouseEnter={() => setTableHover({ rows: r, cols: c })}
                        onClick={() => insertCustomTable(r, c)}
                        aria-label={`Insert ${r} by ${c} table`}
                        className={`h-5 w-5 rounded border transition ${
                          active
                            ? 'border-[#059669] bg-[#10B981]/80'
                            : 'border-[#CFE4D8] bg-white hover:border-[#059669]'
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Explicit Custom Rows & Cols Inputs */}
                <div className="grid grid-cols-2 gap-2 border-t border-[#E6F4EC] pt-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#3F5B4D]">
                      Rows (1-20)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={tableRows}
                      onChange={(e) => setTableRows(Number(e.target.value))}
                      className="squircle-sm w-full border border-[#CFE4D8] bg-[#F8FCFA] px-2.5 py-1.5 text-sm text-[#0F1F18] focus:border-[#059669] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#3F5B4D]">
                      Columns (1-12)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={tableCols}
                      onChange={(e) => setTableCols(Number(e.target.value))}
                      className="squircle-sm w-full border border-[#CFE4D8] bg-[#F8FCFA] px-2.5 py-1.5 text-sm text-[#0F1F18] focus:border-[#059669] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#2E5240]">
                  <input
                    type="checkbox"
                    checked={tableWithHeader}
                    onChange={(e) => setTableWithHeader(e.target.checked)}
                    className="h-4 w-4 accent-[#059669]"
                  />
                  Include header row
                </label>

                <button
                  type="button"
                  onClick={() => insertCustomTable(tableRows, tableCols)}
                  className="squircle-sm mt-3 w-full bg-[#059669] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#047857]"
                >
                  Insert {Math.max(1, Math.min(20, tableRows || 1))} ×{' '}
                  {Math.max(1, Math.min(12, tableCols || 1))} Table
                </button>
              </div>
            )}
          </div>

          {/* Templates Dropdown */}
          <div ref={templateMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setTemplateMenuOpen((o) => !o)}
              className="squircle-sm flex items-center gap-1.5 px-2 py-1.5 text-[13px] font-semibold text-[#2E5240] transition hover:bg-[#ECFDF5] hover:text-[#064E3B]"
            >
              <FileText className="h-[17px] w-[17px] text-[#059669]" />
              Templates
            </button>
            {templateMenuOpen && (
              <div className="squircle absolute left-0 top-full z-40 mt-1.5 w-68 border border-[#CFE4D8] bg-white p-1.5 shadow-[0_14px_34px_-8px_rgba(6,78,59,0.18)]">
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
                    className="squircle-sm flex w-full flex-col px-3 py-2 text-left transition hover:bg-[#ECFDF5]"
                  >
                    <span className="text-sm font-semibold text-[#0F1F18]">
                      {t.name}
                    </span>
                    <span className="text-xs text-[#527362]">{t.description}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Editor Body Area with Vertically Sticky Left Shield Builder Tab */}
      <div className="relative flex flex-1 flex-col">
        {onToggleShieldBuilder && (
          <div className="pointer-events-none absolute inset-y-0 left-0 z-30 w-0">
            <div
              className="sticky pt-3.5"
              style={{ top: `${viewMode === 'write' ? toolbarHeight : 0}px` }}
            >
              <button
                type="button"
                onClick={onToggleShieldBuilder}
                aria-expanded={shieldBuilderOpen}
                aria-label={
                  shieldBuilderOpen
                    ? 'Close Shield Builder panel'
                    : 'Open Shield Builder panel'
                }
                title={
                  shieldBuilderOpen
                    ? 'Click to close Shield Builder'
                    : 'Click to open Shield Builder'
                }
                className={`shield-builder-tab pointer-events-auto relative -ml-[34px] flex w-[34px] cursor-pointer flex-col items-center gap-2 rounded-l-xl border border-r-0 px-1.5 py-3.5 text-white transition-all duration-200 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] ${
                  shieldBuilderOpen
                    ? 'border-[#059669] bg-gradient-to-b from-[#064E3B] via-[#065F46] to-[#0F241A] shadow-[-4px_6px_16px_-4px_rgba(6,78,59,0.38)] hover:from-[#047857] hover:to-[#064E3B]'
                    : 'border-[#10B981]/70 bg-gradient-to-b from-[#059669] via-[#047857] to-[#065F46] shadow-[-4px_6px_16px_-4px_rgba(5,150,105,0.35)] hover:from-[#10B981] hover:via-[#059669] hover:to-[#047857]'
                }`}
              >
                <span
                  className="text-[12px] font-bold tracking-[0.03em] whitespace-nowrap"
                  style={{
                    writingMode: 'vertical-rl',
                    transform: 'rotate(180deg)',
                  }}
                >
                  Shield Builder
                </span>
                {shieldBuilderOpen ? (
                  <ChevronRight className="h-3 w-3 shrink-0 text-[#A3E635]/90" />
                ) : (
                  <ChevronLeft className="h-3 w-3 shrink-0 text-[#A7F3D0]/90" />
                )}
              </button>
            </div>
          </div>
        )}

      {/* WRITE MODE (Clean Uninterrupted GitHub-Width Document Canvas) */}
      {viewMode === 'write' && (
        <div
          ref={writeCanvasRef}
          className="relative flex-1 cursor-text bg-white pl-11 pr-14 py-8 sm:pl-14 sm:pr-20 sm:py-10"
          onClick={(e) => {
            const target = e.target as HTMLElement | null;
            if (
              target?.closest(
                'input, textarea, select, button, label, [data-node-view-wrapper], [data-table-controls="true"]'
              )
            ) {
              return;
            }
            if (editor && !editor.isFocused) {
              editor.chain().focus().run();
            }
          }}
        >
          {editor && (
            <>
              <BlockHandleOverlay editor={editor} containerRef={writeCanvasRef} />
              <TableFloatingControls editor={editor} containerRef={writeCanvasRef} />
            </>
          )}
          <div className="mx-auto max-w-[880px]">
            <EditorContent editor={editor} />
          </div>
        </div>
      )}

      {/* CODE MODE */}
      {viewMode === 'code' && (
        <div className="flex flex-1 flex-col">
          <div className="flex items-center justify-between border-b border-[#DCEBE2] bg-[#F8FCFA] px-4 py-2.5">
            <div className="squircle-sm inline-flex items-center bg-[#E6F4EC] p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setCodeFlavor('markdown')}
                className={`squircle-sm px-3.5 py-1 transition ${
                  codeFlavor === 'markdown'
                    ? 'bg-white text-[#064E3B] shadow-xs ring-1 ring-[#10B981]/20'
                    : 'text-[#3F5B4D] hover:text-[#064E3B]'
                }`}
              >
                Markdown (.md)
              </button>
              <button
                type="button"
                onClick={() => setCodeFlavor('html')}
                className={`squircle-sm px-3.5 py-1 transition ${
                  codeFlavor === 'html'
                    ? 'bg-white text-[#064E3B] shadow-xs ring-1 ring-[#10B981]/20'
                    : 'text-[#3F5B4D] hover:text-[#064E3B]'
                }`}
              >
                HTML
              </button>
            </div>
            <span className="text-xs font-medium text-[#527362]">
              {codeFlavor === 'markdown'
                ? 'Editable Markdown source. Switching to Write syncs your document.'
                : 'Generated HTML output'}
            </span>
          </div>

          <div className="flex flex-1 bg-white">
            <div className="font-code select-none border-r border-[#DCEBE2] bg-[#F4FAF6] px-3.5 py-5 text-right text-sm leading-7 text-[#648071]">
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
                className="font-code min-h-[600px] w-full flex-1 resize-none bg-transparent p-5 text-[15px] leading-7 text-[#0F1F18] focus:outline-none"
              />
            ) : (
              <textarea
                readOnly
                value={generatedHtml}
                className="font-code min-h-[600px] w-full flex-1 resize-none bg-transparent p-5 text-[15px] leading-7 text-[#0F1F18] focus:outline-none"
              />
            )}
          </div>
        </div>
      )}

      {/* PREVIEW MODE */}
      {viewMode === 'preview' && (
        <div className="flex flex-1 flex-col gap-3 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#2E5240]">
              GitHub README Preview (View Only)
            </span>
            <div className="squircle-sm inline-flex items-center bg-[#E6F4EC] p-1">
              <button
                type="button"
                onClick={() => setPreviewTheme('light')}
                className={`squircle-sm flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold transition ${
                  previewTheme === 'light'
                    ? 'bg-white text-[#064E3B] shadow-xs ring-1 ring-[#10B981]/25'
                    : 'text-[#3F5B4D] hover:text-[#064E3B]'
                }`}
              >
                <Sun className="h-3.5 w-3.5 text-[#059669]" />
                Light
              </button>
              <button
                type="button"
                onClick={() => setPreviewTheme('dark')}
                className={`squircle-sm flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold transition ${
                  previewTheme === 'dark'
                    ? 'bg-[#0F241A] text-white shadow-xs'
                    : 'text-[#3F5B4D] hover:text-[#064E3B]'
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
      </div>

      {/* FLOATING SLASH COMMAND MENU */}
      {viewMode === 'write' && slashOpen && filteredSlashCommands.length > 0 && (() => {
        const calloutCmd = filteredSlashCommands.find(
          (c) => c.id === 'callout' && c.subItems && c.subItems.length > 0
        );
        const calloutActive =
          calloutCmd &&
          filteredSlashCommands.findIndex((c) => c.id === 'callout') === slashIndex;
        const showSlashSub =
          Boolean(calloutCmd) &&
          (slashAlertSubOpen ||
            (Boolean(calloutActive) &&
              slashQuery.trim().length > 0 &&
              Boolean(
                calloutCmd?.subItems?.some((s) =>
                  s.label.toLowerCase().includes(slashQuery.trim().toLowerCase())
                )
              )));

        return (
          <div
            data-slash-menu="true"
            onMouseLeave={() => setSlashAlertSubOpen(false)}
            style={{ top: slashPos.top, left: slashPos.left }}
            className="absolute z-40 w-76 rounded-xl border border-[#CFE4D8] bg-white shadow-[0_16px_40px_-10px_rgba(6,78,59,0.2)]"
          >
            <div className="rounded-t-xl border-b border-[#E6F4EC] bg-[#F8FCFA] px-3.5 py-2 text-xs font-semibold text-[#527362]">
              {slashQuery ? `Filter: "${slashQuery}"` : 'Search keyword or select...'}
            </div>
            <div className="max-h-76 overflow-y-auto p-1.5">
              {Object.entries(groupedSlash).map(([groupName, groupItems]) => (
                <div key={groupName} className="mb-1.5 last:mb-0">
                  <div className="px-2.5 py-1 text-[11px] font-bold tracking-wider text-[#527362]">
                    {groupName}
                  </div>
                  {groupItems.map((cmd) => {
                    const globalIdx = filteredSlashCommands.findIndex((c) => c.id === cmd.id);
                    const Icon = cmd.icon;
                    const active = globalIdx === slashIndex;
                    if (cmd.subItems && cmd.subItems.length > 0) {
                      return (
                        <button
                          key={cmd.id}
                          type="button"
                          onMouseEnter={(e) => {
                            const menuEl = e.currentTarget.closest('[data-slash-menu="true"]');
                            if (menuEl) {
                              const mRect = menuEl.getBoundingClientRect();
                              const bRect = e.currentTarget.getBoundingClientRect();
                              setSlashAlertTop(Math.max(0, bRect.top - mRect.top));
                            }
                            setSlashAlertSubOpen(true);
                          }}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            const menuEl = e.currentTarget.closest('[data-slash-menu="true"]');
                            if (menuEl) {
                              const mRect = menuEl.getBoundingClientRect();
                              const bRect = e.currentTarget.getBoundingClientRect();
                              setSlashAlertTop(Math.max(0, bRect.top - mRect.top));
                            }
                            setSlashAlertSubOpen((v) => !v);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition ${
                            active || showSlashSub
                              ? 'bg-[#DCFCE7] font-semibold text-[#065F46]'
                              : 'text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="h-4 w-4 text-[#059669]" />
                            <span className="font-medium">{cmd.label}</span>
                          </span>
                          <ChevronRight className="h-4 w-4 text-[#648071]" />
                        </button>
                      );
                    }
                    return (
                      <button
                        key={cmd.id}
                        type="button"
                        onMouseEnter={() => setSlashAlertSubOpen(false)}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          executeSlashCommand(cmd);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition ${
                          active
                            ? 'bg-[#DCFCE7] font-semibold text-[#065F46]'
                            : 'text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4 text-[#059669]" />
                          <span className="font-medium">{cmd.label}</span>
                        </span>
                        {cmd.shortcut && (
                          <span className="text-xs text-[#648071]">{cmd.shortcut}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            {showSlashSub && calloutCmd?.subItems && (
              <div
                style={{ top: slashAlertTop }}
                className="squircle absolute left-full z-50 ml-1.5 w-44 border border-[#CFE4D8] bg-white p-1.5 shadow-[0_14px_34px_-8px_rgba(6,78,59,0.22)]"
              >
                {calloutCmd.subItems.map((sub) => {
                  const SubIcon = sub.icon;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        if (slashRange) {
                          editor.chain().focus().deleteRange(slashRange).run();
                        }
                        sub.action(editor);
                        setSlashAlertSubOpen(false);
                        setSlashOpen(false);
                        setSlashRange(null);
                        setSlashQuery('');
                      }}
                      className="squircle-sm flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-[#0F1F18] transition hover:bg-[#ECFDF5] hover:text-[#064E3B]"
                    >
                      <SubIcon className={`h-3.5 w-3.5 ${sub.iconCls || 'text-[#059669]'}`} />
                      <span>{sub.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* Subtle Document Footer Stats */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-2xl border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-2.5 text-xs font-semibold text-[#334155]">
        <div className="flex items-center gap-3">
          <span>{wordCount} words</span>
          <span>·</span>
          <span>{codeLineCount} lines</span>
          <span>·</span>
          <span>{markdownText.length} chars</span>
        </div>
        <span>Saved locally</span>
      </div>

      {/* Auto-Detect Repo Stack Modal */}
      <RepoStackDetectorModal
        open={stackDetectorOpen}
        editingSection={editingStackSection}
        onClose={() => {
          setStackDetectorOpen(false);
          setEditingStackSection(null);
        }}
        onInsertBadges={(badges: ShieldItem[], meta: AutoStackMeta) => {
          if (!editor || badges.length === 0) return;
          editor
            .chain()
            .focus()
            .insertContent({
              type: 'shieldRow',
              attrs: {
                items: badges.map((b) => ({ ...b, id: createUid('sh') })),
                align: trayAlign,
                format: trayFormat,
                autoStackMeta: meta,
              },
            })
            .run();
        }}
        onUpdateBadges={(pos, badges: ShieldItem[], meta: AutoStackMeta) => {
          if (!editor || badges.length === 0) return;
          editor
            .chain()
            .focus()
            .command(({ tr, state }) => {
              const targetNode = state.doc.nodeAt(pos);
              if (!targetNode || targetNode.type.name !== 'shieldRow') {
                return false;
              }
              tr.setNodeMarkup(pos, undefined, {
                ...targetNode.attrs,
                items: badges.map((b) => ({ ...b, id: createUid('sh') })),
                autoStackMeta: meta,
              });
              return true;
            })
            .run();
        }}
      />

      {/* Commit & Push README to Connected GitHub Repo Modal */}
      {pushModalOpen && gh.selectedRepo && (
        <div
          onClick={() => setPushModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#064E3B]/25 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleConfirmPush}
            onClick={(e) => e.stopPropagation()}
            className="squircle w-full max-w-md space-y-4 border border-[#CFE4D8] bg-white p-6 text-sm text-[#0F1F18] shadow-[0_24px_60px_-12px_rgba(6,78,59,0.24)]"
          >
            <div className="flex items-center justify-between border-b border-[#E6F4EC] pb-3">
              <div className="flex items-center gap-2">
                <GitCommitHorizontal className="h-5 w-5 text-[#059669]" />
                <h2 className="font-editorial text-lg font-bold text-[#0F1F18]">
                  Push README to GitHub
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPushModalOpen(false)}
                className="squircle-sm p-1.5 text-[#527362] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="squircle-sm space-y-1 border border-[#D5E9DD] bg-[#F8FCFA] p-3.5 text-xs text-[#2E5240]">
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
              <label className="mb-1.5 block text-xs font-bold text-[#0F1F18]">
                Commit Message
              </label>
              <input
                type="text"
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                placeholder="Update README.md via MDStudio"
                required
                className="squircle-sm w-full border border-[#CFE4D8] bg-[#F8FCFA] px-3.5 py-2.5 text-sm text-[#0F1F18] focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
              />
            </div>

            {missingPushImages.length > 0 && (
              <div className="squircle-sm border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                <p className="font-bold">
                  Warning: {missingPushImages.length} image
                  {missingPushImages.length > 1 ? 's' : ''} not found in repository:
                </p>
                <ul className="mt-1.5 max-h-28 list-disc space-y-0.5 overflow-y-auto pl-4 font-code text-[11px]">
                  {missingPushImages.map((imgPath) => (
                    <li key={imgPath} className="break-all">
                      {imgPath}
                    </li>
                  ))}
                </ul>
                <p className="mt-1.5 text-[11px]">
                  Drop the missing image file(s) into the editor or upload via <strong>Repo</strong> so they don&apos;t appear broken on GitHub.
                </p>
              </div>
            )}

            {pushResult?.ok && (
              <div className="squircle-sm border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-xs text-[#065F46]">
                <p className="font-bold">
                  Committed &amp; pushed successfully!
                  {pushResult.uploadedImages
                    ? ` (${pushResult.uploadedImages} image${pushResult.uploadedImages > 1 ? 's' : ''} uploaded)`
                    : ''}
                </p>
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
              <div className="squircle-sm border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-semibold text-[#DC2626]">
                {pushResult.error}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPushModalOpen(false)}
                className="squircle-sm border border-[#CFE4D8] bg-white px-4 py-2 text-xs font-semibold text-[#3F5B4D] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={gh.pushingReadme}
                className="squircle-sm inline-flex items-center gap-1.5 bg-[#064E3B] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#047857] disabled:opacity-60"
              >
                <GitCommitHorizontal className="h-4 w-4 text-[#A3E635]" />
                {gh.pushingReadme ? 'Pushing...' : 'Commit & Push'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
