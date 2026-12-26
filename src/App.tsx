import { useCallback, useEffect, useRef, useState } from 'react';
import { Editor } from '@tiptap/react';
import mdStudioLogo from './assets/md_logo_mark.svg';
import { MarkTextReadmeEditor } from './components/MarkTextReadmeEditor';
import { ShieldBuilderPanel } from './components/ShieldBuilderPanel';
import { Alignment, CodeFormat, ShieldItem } from './types/studio';

export function App() {
  const [trayItems, setTrayItems] = useState<ShieldItem[]>([]);
  const [align] = useState<Alignment>('center');
  const [format] = useState<CodeFormat>('markdown');
  const [toast, setToast] = useState<string | null>(null);
  const editorRef = useRef<Editor | null>(null);

  // Prevent accidental browser file navigation when dropping an image outside a drop zone
  useEffect(() => {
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

    let appendedToNearby = false;
    const cursorPos = selection.from;
    state.doc.descendants((node, pos) => {
      if (appendedToNearby) return false;
      if (node.type.name === 'shieldRow') {
        const endPos = pos + node.nodeSize;
        if (Math.abs(cursorPos - endPos) <= 3 || Math.abs(cursorPos - pos) <= 2) {
          const existing = (node.attrs.items as ShieldItem[]) || [];
          const tr = state.tr.setNodeMarkup(pos, undefined, {
            ...node.attrs,
            items: [...existing, item],
          });
          editor.view.dispatch(tr);
          appendedToNearby = true;
          return false;
        }
      }
      return true;
    });

    if (appendedToNearby) return;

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
    <div className="min-h-screen bg-[#FBF7EE] text-[#292524]">
      <header className="border-b border-[#E8E0CB] bg-[#FCF9F0]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1680px] items-center justify-between gap-4 px-5 py-3 sm:px-7">
          <div className="flex items-center gap-3">
            <img
              src={mdStudioLogo}
              alt="MDStudio Logo"
              className="h-10 w-auto shrink-0 object-contain"
            />
            <div>
              <h1 className="font-editorial text-xl font-bold leading-tight tracking-tight text-[#1C1917]">
                MDStudio
              </h1>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8C7A5B]">
                github readme studio
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1680px] grid-cols-1 gap-5 px-5 py-5 sm:px-7 lg:grid-cols-12">
        <aside className="lg:sticky lg:top-5 lg:col-span-4 lg:self-start">
          <ShieldBuilderPanel onAddShield={handleAddShield} />
        </aside>

        <section className="lg:col-span-8">
          <MarkTextReadmeEditor
            onEditorReady={handleEditorReady}
            trayItems={trayItems}
            trayAlign={align}
            trayFormat={format}
          />
        </section>
      </main>

      {toast && (
        <div className="squircle fixed bottom-5 right-5 z-50 border border-[#D98A0F]/60 bg-[#1C1917] px-4 py-2.5 text-sm font-semibold text-[#FEF3C7] shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
