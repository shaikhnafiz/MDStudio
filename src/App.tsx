import { useCallback, useEffect, useRef, useState } from 'react';
import { Editor } from '@tiptap/react';
import { CheckCircle2, Star } from 'lucide-react';
import { GitHubRepoConnectBar } from './components/GitHubRepoConnectBar';
import { MarkTextReadmeEditor } from './components/MarkTextReadmeEditor';
import { ShieldBuilderPanel } from './components/ShieldBuilderPanel';
import { Alignment, CodeFormat, ShieldItem } from './types/studio';
import { initGitHubSession, useGitHubRepoState } from './utils/githubRepoStore';

export function App() {
  const [trayItems, setTrayItems] = useState<ShieldItem[]>([]);
  const [align] = useState<Alignment>('center');
  const [format] = useState<CodeFormat>('markdown');
  const [toast, setToast] = useState<string | null>(null);
  const [starCount, setStarCount] = useState<number | null>(null);
  const editorRef = useRef<Editor | null>(null);
  const gh = useGitHubRepoState();

  // Fetch GitHub repo star count (works automatically once repo is public, or via connected token)
  useEffect(() => {
    let cancelled = false;
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
    };
    if (gh.token) {
      headers.Authorization = `Bearer ${gh.token}`;
    }
    fetch('https://api.github.com/repos/shaikhnafiz/MDStudio', { headers })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { stargazers_count?: number } | null) => {
        if (!cancelled && typeof data?.stargazers_count === 'number') {
          setStarCount(data.stargazers_count);
        }
      })
      .catch(() => {
        // Ignore silently when repo is private or offline
      });
    return () => {
      cancelled = true;
    };
  }, [gh.token]);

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
    <div className="min-h-screen bg-[#F2FBF6] text-[#0F1F18]">
      <header className="relative z-50 border-b border-[#D5E9DD] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-4 px-5 py-3 sm:px-7">
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/"
              className="flex items-baseline gap-0.5 text-2xl font-extrabold tracking-tight text-[#0F1F18] transition hover:opacity-85"
            >
              <span className="text-[#059669]">MD</span>
              <span>Studio</span>
              <span className="ml-1 inline-block h-2 w-2 rounded-full bg-[#65A30D]" />
            </a>
            <span className="hidden text-[#B7DEC9] sm:inline">/</span>
            <span className="hidden rounded-lg border border-[#D5E9DD] bg-[#F2FBF6] px-2.5 py-1 font-code text-xs font-semibold text-[#2E5240] sm:inline">
              github readme studio
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="https://github.com/shaikhnafiz/MDStudio"
              target="_blank"
              rel="noreferrer"
              className="squircle-sm inline-flex items-center gap-2 border border-[#CFE4D8] bg-white px-3.5 py-2 text-sm font-semibold text-[#0F1F18] shadow-2xs transition hover:border-[#10B981] hover:bg-[#ECFDF5] hover:text-[#064E3B]"
            >
              <Star className="h-4 w-4 fill-[#84CC16] text-[#65A30D]" />
              <span>Star</span>
              {starCount !== null && (
                <span className="rounded-md bg-[#DCFCE7] px-2 py-0.5 font-code text-xs font-bold text-[#065F46]">
                  {starCount}
                </span>
              )}
            </a>

            <GitHubRepoConnectBar />
          </div>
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
        <div className="squircle fixed bottom-5 right-5 z-50 flex items-center gap-2.5 border border-[#A7F3D0] bg-[#0F241A] px-4 py-3 text-sm font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4ADE80]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default App;
