import { useCallback, useEffect, useRef, useState } from 'react';
import { Editor } from '@tiptap/react';
import mdStudioLogo from './assets/md_logo_mark.svg';
import { GitHubRepoConnectBar } from './components/GitHubRepoConnectBar';
import { MarkTextReadmeEditor } from './components/MarkTextReadmeEditor';
import { ShieldBuilderPanel } from './components/ShieldBuilderPanel';
import { Alignment, CodeFormat, ShieldItem } from './types/studio';
import { initGitHubSession } from './utils/githubRepoStore';

export function App() {
  const [trayItems, setTrayItems] = useState<ShieldItem[]>([]);
  const [align] = useState<Alignment>('center');
  const [format] = useState<CodeFormat>('markdown');
  const [toast, setToast] = useState<string | null>(null);
  const editorRef = useRef<Editor | null>(null);

  // Prevent accidental browser file navigation when dropping an image outside a drop zone
  useEffect(() => {
    initGitHubSession();
    const prevent = (e: DragEvent) => {
      e.preventDefault();
    };
    window.addEventListener('dragover', prevent);
    window.addEventListener('drop', prevent);
    return () => {
      window.removeEventListener('dragover', prevent);
      window.removeEventListener('drop', prevent);
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2000);
  };

  const handleEditorReady = useCallback((editor: Editor | null) => {
    editorRef.current = editor;
  }, []);

  const insertOrAppendShieldToEditor = (item: ShieldItem) => {
    const editor = editorRef.current;
    if (!editor) return;

    const { state } = editor;
    const { selection } = state;

    // 1. If a shieldRow is currently selected, append directly to it
    const selectedNode = state.doc.nodeAt(selection.from);
    if (selectedNode?.type.name === 'shieldRow') {
      const existing = (selectedNode.attrs.items as ShieldItem[]) || [];
      editor
        .chain()
        .focus()
        .updateAttributes('shieldRow', {
          items: [...existing, item],
        })
        .run();
      return;
    }

    // 2. Find any shieldRow separated from the cursor ONLY by empty paragraphs (or right near cursor)
    const cursorPos = selection.from;
    const shieldRows: { pos: number; size: number; items: ShieldItem[]; attrs: Record<string, unknown> }[] = [];
    state.doc.descendants((node, pos) => {
      if (node.type.name === 'shieldRow') {
        shieldRows.push({
          pos,
          size: node.nodeSize,
          items: (node.attrs.items as ShieldItem[]) || [],
          attrs: node.attrs as Record<string, unknown>,
        });
      }
      return true;
    });

    for (const sr of shieldRows) {
      const start = Math.min(cursorPos, sr.pos + sr.size);
      const end = Math.max(cursorPos, sr.pos);
      const betweenText =
        end > start ? state.doc.textBetween(start, end, '', '').trim() : '';

      // If no text/content separates the cursor from this shieldRow, append to it!
      if (betweenText === '' && Math.abs(cursorPos - sr.pos) <= 120) {
        const tr = state.tr.setNodeMarkup(sr.pos, undefined, {
          ...sr.attrs,
          items: [...sr.items, item],
        });
        editor.view.dispatch(tr);
        return;
      }
    }

    // 3. Otherwise insert a new shieldRow right at the cursor
    editor
      .chain()
      .focus()
      .insertContent({
        type: 'shieldRow',
        attrs: {
          items: [item],
          align,
          format,
        },
      })
      .run();
  };

  const handleAddShield = (item: ShieldItem) => {
    setTrayItems((prev) => [...prev, item]);
    insertOrAppendShieldToEditor(item);
    showToast(`Added "${item.title}"`);
  };

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#18181B]">
      <header className="relative z-50 border-b border-[#E4E4E7] bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1680px] items-center justify-between gap-4 px-5 py-2.5 sm:px-7">
          <div className="flex items-center gap-3">
            <img
              src={mdStudioLogo}
              alt="MDStudio Logo"
              className="h-9 w-auto shrink-0 object-contain"
            />
            <div className="flex items-center gap-2.5">
              <h1 className="font-editorial text-lg font-bold leading-tight text-[#111827]">
                MDStudio
              </h1>
              <span className="hidden text-[#D4D4D8] sm:inline">/</span>
              <span className="hidden rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-code text-[11px] font-medium text-[#71717A] sm:inline">
                github readme studio
              </span>
            </div>
          </div>

          <GitHubRepoConnectBar />
        </div>
      </header>

      <main className="mx-auto grid max-w-[1680px] grid-cols-1 gap-5 px-5 py-5 sm:px-7 lg:grid-cols-12">
        <aside aria-label="GitHub Shield Builder" className="lg:sticky lg:top-5 lg:col-span-4 lg:self-start">
          <ShieldBuilderPanel onAddShield={handleAddShield} />
        </aside>

        <section aria-label="README.md Rich Text Editor and Preview" className="lg:col-span-8">
          <MarkTextReadmeEditor
            onEditorReady={handleEditorReady}
            trayItems={trayItems}
            trayAlign={align}
            trayFormat={format}
          />
        </section>
      </main>

      {toast && (
        <div className="squircle fixed bottom-5 right-5 z-50 border border-black/10 bg-[#18181B] px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
