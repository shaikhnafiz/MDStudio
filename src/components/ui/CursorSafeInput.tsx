import React, { useEffect, useRef, useState } from 'react';

interface CursorSafeInputProps {
  value: string;
  onChangeValue: (next: string) => void;
  transformOnPasteOrBlur?: (val: string) => string;
  placeholder?: string;
  className?: string;
  type?: string;
}

/**
 * Controlled input safe inside ProseMirror/Tiptap ReactNodeViews.
 * Preserves caret position when editing in the middle of URLs and only runs
 * URL normalization on paste or blur rather than mid-keystroke.
 */
export const CursorSafeInput: React.FC<CursorSafeInputProps> = ({
  value,
  onChangeValue,
  transformOnPasteOrBlur,
  placeholder,
  className = '',
  type = 'text',
}) => {
  const [draft, setDraft] = useState(value);
  const lastCommittedRef = useRef(value);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (value !== lastCommittedRef.current) {
      lastCommittedRef.current = value;
      setDraft(value);
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    setDraft(next);
    lastCommittedRef.current = next;
    onChangeValue(next);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.stopPropagation();
    if (!transformOnPasteOrBlur) return;
    const pasted = e.clipboardData.getData('text');
    if (!pasted) return;
    const cleaned = transformOnPasteOrBlur(pasted);
    if (cleaned !== pasted) {
      e.preventDefault();
      const el = inputRef.current;
      const start = el?.selectionStart ?? draft.length;
      const end = el?.selectionEnd ?? draft.length;
      const next =
        draft.slice(0, start) + cleaned + draft.slice(end);
      setDraft(next);
      lastCommittedRef.current = next;
      onChangeValue(next);
      requestAnimationFrame(() => {
        if (inputRef.current) {
          const caret = start + cleaned.length;
          inputRef.current.setSelectionRange(caret, caret);
        }
      });
    }
  };

  const handleBlur = () => {
    if (!transformOnPasteOrBlur) return;
    const cleaned = transformOnPasteOrBlur(draft);
    if (cleaned !== draft) {
      setDraft(cleaned);
      lastCommittedRef.current = cleaned;
      onChangeValue(cleaned);
    }
  };

  return (
    <input
      ref={inputRef}
      type={type}
      value={draft}
      placeholder={placeholder}
      onMouseDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onChange={handleChange}
      onPaste={handlePaste}
      onBlur={handleBlur}
      className={className}
    />
  );
};
