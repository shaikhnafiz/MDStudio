import React, { useEffect, useMemo, useState } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import {
  resolveRepoImagePreview,
  useGitHubRepoState,
} from '../utils/githubRepoStore';
import {
  replaceLocalPreviewsInHtml,
  subscribeLocalPreviews,
} from '../utils/localPreviewStore';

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
  const gh = useGitHubRepoState();
  const [previewTick, setPreviewTick] = useState(0);

  useEffect(() => {
    return subscribeLocalPreviews(() => setPreviewTick((t) => t + 1));
  }, []);

  // Resolve any relative repo paths (or private raw.githubusercontent URLs) referenced in Markdown
  useEffect(() => {
    if (!gh.selectedRepo || !content.trim()) return;
    const rawHtml = marked.parse(content, { async: false }) as string;
    const srcMatches = rawHtml.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi);
    for (const m of srcMatches) {
      if (m[1]) {
        void resolveRepoImagePreview(m[1]);
      }
    }
  }, [content, gh.selectedRepo, gh.selectedBranch, gh.repoImages]);

  const sanitizedHtml = useMemo(() => {
    if (!content.trim()) return '';
    const rawHtml = marked.parse(content, { async: false }) as string;
    const clean = DOMPurify.sanitize(rawHtml, {
      ADD_TAGS: ['sub', 'sup', 'details', 'summary'],
      ADD_ATTR: ['align', 'width', 'height', 'target', 'rel'],
    });
    return replaceLocalPreviewsInHtml(clean);
  }, [content, previewTick]);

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
