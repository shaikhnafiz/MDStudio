import React, { useMemo } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { replaceLocalPreviewsInHtml } from '../utils/localPreviewStore';

interface MarkdownPreviewProps {
  content: string;
  theme: 'light' | 'dark';
  emptyMessage?: string;
}

marked.setOptions({
  gfm: true,
  breaks: false,
});

export const MarkdownPreview: React.FC<MarkdownPreviewProps> = ({
  content,
  theme,
  emptyMessage = 'Nothing to preview yet.',
}) => {
  const sanitizedHtml = useMemo(() => {
    if (!content.trim()) return '';
    const rawHtml = marked.parse(content, { async: false }) as string;
    const clean = DOMPurify.sanitize(rawHtml, {
      ADD_TAGS: ['sub', 'sup', 'details', 'summary'],
      ADD_ATTR: ['align', 'width', 'height', 'target', 'rel'],
    });
    return replaceLocalPreviewsInHtml(clean);
  }, [content]);

  return (
    <div
      className={`gh-preview min-h-[540px] rounded-2xl border p-6 transition-colors ${
        theme === 'dark'
          ? 'gh-dark border-[#30363d]'
          : 'gh-light border-[#D6CFC2]'
      }`}
    >
      {sanitizedHtml ? (
        <div dangerouslySetInnerHTML={{ __html: sanitizedHtml }} />
      ) : (
        <p className="text-base opacity-60">{emptyMessage}</p>
      )}
    </div>
  );
};
