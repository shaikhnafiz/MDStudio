import { useCallback, useEffect, useRef, useState } from 'react';
import { Editor } from '@tiptap/react';
import { CheckCircle2, Github, Scale, Star } from 'lucide-react';
import websiteHeaderLogo from './assets/MDStudio-website-header-logo.svg';
import { GitHubRepoConnectBar } from './components/GitHubRepoConnectBar';
import { MarkTextReadmeEditor } from './components/MarkTextReadmeEditor';
import { ShieldBuilderPanel } from './components/ShieldBuilderPanel';
import { Alignment, CodeFormat, ShieldItem } from './types/studio';
import { initGitHubSession, useGitHubRepoState } from './utils/githubRepoStore';

export function App() {
  const [trayItems, setTrayItems] = useState<ShieldItem[]>([]);
  const [align] = useState<Alignment>('center');
  const [format] = useState<CodeFormat>('markdown');
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [isBuilderAnimating, setIsBuilderAnimating] = useState(false);
  const builderAnimTimerRef = useRef<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [starCount, setStarCount] = useState<number | string | null>(() => {
    try {
      const raw = localStorage.getItem('mdstudio_star_count_v1');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { count?: number | string; ts?: number };
      if (
        (typeof parsed.count === 'number' || typeof parsed.count === 'string') &&
        typeof parsed.ts === 'number' &&
        Date.now() - parsed.ts < 5 * 60 * 1000
      ) {
        return parsed.count;
      }
    } catch {
      // ignore storage errors
    }
    return null;
  });
  const editorRef = useRef<Editor | null>(null);
  const gh = useGitHubRepoState();

  // Fetch GitHub repo star count from the Action-updated public/stars.json file (no API rate limit),
  // with authenticated/fallback endpoints only if the static file cannot be reached
  useEffect(() => {
    let cancelled = false;

    const saveStarCount = (count: number | string) => {
      if (cancelled) return;
      setStarCount(count);
      try {
        localStorage.setItem(
          'mdstudio_star_count_v1',
          JSON.stringify({ count, ts: Date.now() })
        );
      } catch {
        // ignore storage errors
      }
    };

    const fetchFromStaticJson = async (url: string, noStore = false) => {
      try {
        const res = await fetch(url, noStore ? { cache: 'no-store' } : undefined);
        if (!res.ok) return null;
        const data = (await res.json()) as { stars?: number };
        return typeof data?.stars === 'number' ? data.stars : null;
      } catch {
        return null;
      }
    };

    const fetchFromGitHubApi = async (token?: string | null) => {
      try {
        const headers: Record<string, string> = {
          Accept: 'application/vnd.github+json',
        };
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
        const res = await fetch('https://api.github.com/repos/shaikhnafiz/MDStudio', {
          headers,
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { stargazers_count?: number };
        return typeof data?.stargazers_count === 'number' ? data.stargazers_count : null;
      } catch {
        return null;
      }
    };

    const fetchFromUngh = async () => {
      try {
        const res = await fetch('https://ungh.cc/repos/shaikhnafiz/MDStudio');
        if (!res.ok) return null;
        const data = (await res.json()) as { repo?: { stars?: number } };
        return typeof data?.repo?.stars === 'number' ? data.repo.stars : null;
      } catch {
        return null;
      }
    };

    const fetchFromShields = async () => {
      try {
        const res = await fetch('https://img.shields.io/github/stars/shaikhnafiz/MDStudio.json');
        if (!res.ok) return null;
        const data = (await res.json()) as { value?: string; message?: string };
        const raw = data?.value ?? data?.message;
        if (
          typeof raw === 'string' &&
          raw.trim() &&
          raw !== 'invalid' &&
          raw !== 'repo not found'
        ) {
          return raw.trim();
        }
        return null;
      } catch {
        return null;
      }
    };

    (async () => {
      try {
        // 1. Primary: Raw GitHub file updated 4x/day (or manually) by GitHub Action
        const rawStars = await fetchFromStaticJson(
          'https://raw.githubusercontent.com/shaikhnafiz/MDStudio/main/public/stars.json',
          true
        );
        if (rawStars !== null) {
          saveStarCount(rawStars);
          return;
        }

        // 2. Fallback: Same-origin bundled public/stars.json
        const localStars = await fetchFromStaticJson('/stars.json', true);
        if (localStars !== null) {
          saveStarCount(localStars);
          return;
        }

        // 3. Fallback: Connected token GitHub API / public mirrors
        if (gh.token) {
          const apiCount = await fetchFromGitHubApi(gh.token);
          if (apiCount !== null) {
            saveStarCount(apiCount);
            return;
          }
        }

        const unghCount = await fetchFromUngh();
        if (unghCount !== null) {
          saveStarCount(unghCount);
          return;
        }

        const shieldsCount = await fetchFromShields();
        if (shieldsCount !== null) {
          saveStarCount(shieldsCount);
        }
      } catch {
        // Ignore silently when offline or unreachable
      }
    })();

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

  const handleToggleBuilder = useCallback(() => {
    setIsBuilderAnimating(true);
    if (builderAnimTimerRef.current !== null) {
      window.clearTimeout(builderAnimTimerRef.current);
    }
    builderAnimTimerRef.current = window.setTimeout(() => {
      setIsBuilderAnimating(false);
      builderAnimTimerRef.current = null;
    }, 380);

    setIsBuilderOpen((prev) => {
      const next = !prev;
      if (next && typeof window !== 'undefined' && window.innerWidth < 1024) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return next;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (builderAnimTimerRef.current !== null) {
        window.clearTimeout(builderAnimTimerRef.current);
      }
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A]">
      <header className="relative z-50 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto max-w-[1680px] px-5 py-3 sm:px-7">
          <div
            className={`mx-auto flex w-full flex-wrap items-center justify-between gap-3 transition-[max-width,padding] duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isBuilderOpen ? 'max-w-[1624px] pl-0' : 'max-w-[1076px] pl-9'
            }`}
          >
            <a
              href="/"
              aria-label="MDStudio Home"
              className="inline-flex shrink-0 items-center transition hover:opacity-90"
            >
              <img
                src={websiteHeaderLogo}
                alt="MDStudio"
                className="h-9 w-auto select-none sm:h-10"
                draggable={false}
              />
            </a>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <a
                href="https://github.com/shaikhnafiz/MDStudio"
                target="_blank"
                rel="noreferrer"
                className="squircle-btn inline-flex min-h-[40px] shrink-0 items-center gap-2 border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-semibold text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-[#10B981] hover:bg-[#ECFDF5] hover:text-[#065F46]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Star className="h-4 w-4 shrink-0 fill-[#84CC16] text-[#65A30D]" />
                  <span>Star</span>
                </span>
                {starCount !== null && (
                  <span className="border-l border-[#E2E8F0] pl-2 text-sm font-semibold tabular-nums text-[#059669]">
                    {starCount}
                  </span>
                )}
              </a>

              <GitHubRepoConnectBar />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col items-center px-5 py-5 sm:px-7 lg:flex-row lg:items-start lg:justify-center">
        <aside
          aria-label="GitHub Shield Builder"
          aria-hidden={!isBuilderOpen}
          className={`transition-[width,margin,opacity,transform] duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] lg:sticky lg:top-5 lg:shrink-0 lg:self-start ${
            isBuilderOpen && !isBuilderAnimating ? 'overflow-visible' : 'overflow-hidden'
          } ${
            isBuilderOpen
              ? 'mb-5 w-full max-w-[1076px] opacity-100 translate-x-0 lg:mb-0 lg:mr-5 lg:w-[380px] lg:max-w-none xl:w-[440px] 2xl:w-[528px]'
              : 'pointer-events-none hidden lg:block lg:mr-0 lg:w-0 lg:-translate-x-5 lg:opacity-0'
          }`}
        >
          <div className="w-full lg:w-[380px] xl:w-[440px] 2xl:w-[528px]">
            <ShieldBuilderPanel onAddShield={handleAddShield} />
          </div>
        </aside>

        <section
          aria-label="README.md Rich Text Editor and Preview"
          className="w-full min-w-0 max-w-[1076px] pl-9 transition-[width,max-width,transform] duration-350 ease-[cubic-bezier(0.22,1,0.36,1)]"
        >
          <MarkTextReadmeEditor
            onEditorReady={handleEditorReady}
            trayItems={trayItems}
            trayAlign={align}
            trayFormat={format}
            shieldBuilderOpen={isBuilderOpen}
            onToggleShieldBuilder={handleToggleBuilder}
          />
        </section>
      </main>

      <footer className="mt-auto border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-7">
          <div className="flex flex-wrap items-center gap-3 text-sm text-[#334155]">
            <span>
              Developed by{' '}
              <span className="font-bold text-[#0F172A]">Nafiz Barakah</span>
            </span>
            <span className="text-[#CBD5E1]" aria-hidden="true">
              |
            </span>
            <a
              href="https://github.com/shaikhnafiz/MDStudio/blob/main/LICENSE"
              target="_blank"
              rel="noreferrer"
              className="squircle-sm inline-flex items-center gap-1.5 border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-xs font-semibold text-[#065F46] transition hover:border-[#10B981] hover:bg-[#DCFCE7]"
            >
              <Scale className="h-3.5 w-3.5 text-[#059669]" />
              MIT License
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="https://github.com/shaikhnafiz"
              target="_blank"
              rel="noreferrer"
              className="squircle-sm inline-flex items-center gap-2 border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-semibold text-[#0F172A] transition hover:border-[#10B981] hover:bg-[#ECFDF5] hover:text-[#065F46]"
            >
              <Github className="h-4 w-4 text-[#059669]" />
              <span>GitHub</span>
            </a>

            <a
              href="https://www.facebook.com/nafizbarakah"
              target="_blank"
              rel="noreferrer"
              className="squircle-sm inline-flex items-center gap-2 border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-semibold text-[#0F172A] transition hover:border-[#10B981] hover:bg-[#ECFDF5] hover:text-[#065F46]"
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
                className="h-4 w-4 text-[#059669]"
              >
                <path d="M22 12.061C22 6.504 17.523 2 12 2S2 6.504 2 12.061C2 17.083 5.657 21.245 10.438 22v-7.03H7.898v-2.909h2.54V9.845c0-2.522 1.492-3.915 3.777-3.915 1.094 0 2.238.197 2.238.197v2.476h-1.26c-1.243 0-1.63.775-1.63 1.57v1.888h2.773l-.443 2.909h-2.33V22C18.343 21.245 22 17.083 22 12.061Z" />
              </svg>
              <span>Facebook</span>
            </a>
          </div>
        </div>
      </footer>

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
