import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { SIMPLE_ICON_CATALOG, SimpleIconEntry } from '../../data/presets';
import {
  FALLBACK_LUCIDE_ICONS,
  fetchLucideSvg,
  getCachedLucideSvg,
  loadAllLucideIcons,
  LucideIconEntry,
} from '../../utils/lucideIcons';

interface SimpleIconPickerProps {
  value: string;
  onChange: (slug: string) => void;
  onLucideLoaded?: () => void;
}

const CHAR_MAP: Record<string, string> = {
  '+': 'plus',
  '.': 'dot',
  '&': 'and',
  '#': 'sharp',
  đ: 'd',
  ħ: 'h',
  ı: 'i',
  ĸ: 'k',
  ŀ: 'l',
  ł: 'l',
  ß: 'ss',
  ŧ: 't',
};

function titleToSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[+.&#đħıĸŀłßŧ]/g, (c) => CHAR_MAP[c] || c)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

let cachedFullIcons: SimpleIconEntry[] | null = null;
let fetchPromise: Promise<SimpleIconEntry[]> | null = null;

async function loadAllSimpleIcons(): Promise<SimpleIconEntry[]> {
  if (cachedFullIcons) return cachedFullIcons;
  if (fetchPromise) return fetchPromise;

  fetchPromise = fetch(
    'https://cdn.jsdelivr.net/npm/simple-icons@latest/_data/simple-icons.json'
  )
    .then((res) => (res.ok ? res.json() : []))
    .then((raw: { title: string; slug?: string }[]) => {
      if (!Array.isArray(raw) || raw.length === 0) return SIMPLE_ICON_CATALOG;
      const mapped: SimpleIconEntry[] = raw.map((item) => ({
        label: item.title,
        slug: item.slug || titleToSlug(item.title),
      }));
      cachedFullIcons = mapped;
      return mapped;
    })
    .catch(() => SIMPLE_ICON_CATALOG);

  return fetchPromise;
}

export const SimpleIconPicker: React.FC<SimpleIconPickerProps> = ({
  value,
  onChange,
  onLucideLoaded,
}) => {
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<'simple' | 'more'>('simple');
  const [query, setQuery] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const [loadingSlug, setLoadingSlug] = useState<string | null>(null);
  const [allSimple, setAllSimple] = useState<SimpleIconEntry[]>(
    cachedFullIcons || SIMPLE_ICON_CATALOG
  );
  const [allMore, setAllMore] = useState<LucideIconEntry[]>(FALLBACK_LUCIDE_ICONS);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setImgFailed(false);
    const trimmed = value.trim().toLowerCase();
    if (trimmed.startsWith('lucide:')) {
      const slug = trimmed.slice('lucide:'.length).trim();
      if (slug && !getCachedLucideSvg(slug)) {
        fetchLucideSvg(slug).then((svg) => {
          if (svg) onLucideLoaded?.();
        });
      }
    }
  }, [value, onLucideLoaded]);

  useEffect(() => {
    if (!open) return;
    if (source === 'simple' && !cachedFullIcons) {
      loadAllSimpleIcons().then(setAllSimple);
    }
    if (source === 'more') {
      loadAllLucideIcons().then(setAllMore);
    }
  }, [open, source]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filteredSimple = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = !q
      ? allSimple
      : allSimple.filter(
          (i) => i.slug.includes(q) || i.label.toLowerCase().includes(q)
        );
    return list.slice(0, 80);
  }, [allSimple, query]);

  const filteredMore = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = !q
      ? allMore
      : allMore.filter(
          (i) =>
            i.slug.includes(q) ||
            i.tags.some((tag) => tag.toLowerCase().includes(q))
        );
    return list.slice(0, 80);
  }, [allMore, query]);

  const cleanVal = value.trim().toLowerCase();
  const isMoreVal = cleanVal.startsWith('lucide:');
  const activeMoreSlug = isMoreVal ? cleanVal.slice('lucide:'.length).trim() : '';

  const previewIconUrl = isMoreVal
    ? activeMoreSlug
      ? `https://cdn.jsdelivr.net/npm/lucide-static@latest/icons/${encodeURIComponent(activeMoreSlug)}.svg`
      : ''
    : cleanVal
      ? `https://cdn.jsdelivr.net/npm/simple-icons@latest/icons/${encodeURIComponent(cleanVal)}.svg`
      : '';

  const handleSelectMore = async (slug: string) => {
    setLoadingSlug(slug);
    await fetchLucideSvg(slug);
    setLoadingSlug(null);
    onChange(`lucide:${slug}`);
    onLucideLoaded?.();
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          {previewIconUrl && !imgFailed && (
            <img
              src={previewIconUrl}
              alt=""
              onError={() => setImgFailed(true)}
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 object-contain"
            />
          )}
          <input
            type="text"
            value={isMoreVal ? activeMoreSlug : value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="react, figma, rocket..."
            className={`squircle-sm w-full border border-[#E4E4E7] bg-[#FAFAFA] py-2 pr-8 text-sm text-[#18181B] placeholder:text-[#A1A1AA] transition focus:border-[#D97706] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D97706]/15 ${
              previewIconUrl && !imgFailed ? 'pl-9' : 'pl-3'
            }`}
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="squircle-sm absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#71717A] hover:text-[#18181B]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="squircle-sm flex h-[38px] shrink-0 items-center justify-center border border-[#E4E4E7] bg-white px-3.5 text-sm font-semibold text-[#18181B] shadow-2xs transition hover:border-[#D4D4D8] hover:bg-[#FAFAFA] active:scale-[0.98]"
        >
          Icons
        </button>
      </div>

      {open && (
        <div className="squircle absolute left-0 top-full z-50 mt-2 w-full min-w-[340px] border border-[#E4E4E7] bg-white p-3 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.14)]">
          <div className="squircle-sm mb-2.5 grid grid-cols-2 gap-1 bg-[#F4F4F5] p-1">
            <button
              type="button"
              onClick={() => setSource('simple')}
              className={`squircle-sm px-2.5 py-1.5 text-xs font-semibold transition ${
                source === 'simple'
                  ? 'bg-white text-[#18181B] shadow-xs ring-1 ring-black/[0.06]'
                  : 'text-[#71717A] hover:text-[#18181B]'
              }`}
            >
              Brand Icons
            </button>
            <button
              type="button"
              onClick={() => setSource('more')}
              className={`squircle-sm px-2.5 py-1.5 text-xs font-semibold transition ${
                source === 'more'
                  ? 'bg-white text-[#18181B] shadow-xs ring-1 ring-black/[0.06]'
                  : 'text-[#71717A] hover:text-[#18181B]'
              }`}
            >
              More Icons
            </button>
          </div>

          <div className="relative mb-3">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#A1A1AA]" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                source === 'simple'
                  ? `Search ${allSimple.length > 500 ? '3,000+' : '95+'} brand slugs...`
                  : `Search ${allMore.length > 200 ? '1,500+' : ''} icon slugs (rocket, shield...)`
              }
              className="squircle-sm w-full border border-[#E4E4E7] bg-[#FAFAFA] py-1.5 pl-9 pr-3 text-sm text-[#18181B] transition focus:border-[#D97706] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D97706]/15"
            />
          </div>

          {/* Boxless Grid Layout Showing Icon + Name/Slug */}
          {source === 'simple' ? (
            <div className="grid max-h-64 grid-cols-4 gap-x-2 gap-y-3 overflow-y-auto px-1 py-1">
              {filteredSimple.map((icon) => {
                const active = !isMoreVal && cleanVal === icon.slug;
                return (
                  <button
                    key={`${icon.slug}-${icon.label}`}
                    type="button"
                    onClick={() => {
                      onChange(icon.slug);
                      setOpen(false);
                    }}
                    className={`squircle-sm flex flex-col items-center gap-1.5 px-1.5 py-2 text-center transition ${
                      active
                        ? 'bg-[#FEF3C7]/70 text-[#92400E]'
                        : 'text-[#18181B] hover:bg-[#F4F4F5]'
                    }`}
                  >
                    <img
                      src={`https://cdn.jsdelivr.net/npm/simple-icons@latest/icons/${icon.slug}.svg`}
                      alt={icon.slug}
                      onError={(e) => {
                        const btn = e.currentTarget.closest('button');
                        if (btn) btn.style.display = 'none';
                      }}
                      className="h-5 w-5 shrink-0 object-contain opacity-85"
                      loading="lazy"
                    />
                    <span className="w-full truncate text-[11px] font-medium leading-tight">
                      {icon.slug}
                    </span>
                  </button>
                );
              })}

              {filteredSimple.length === 0 && (
                <div className="col-span-4 py-4 text-center text-sm text-[#78716C]">
                  No brand icons matched "{query}". Try{' '}
                  <button
                    type="button"
                    onClick={() => setSource('more')}
                    className="font-semibold text-[#EA580C] underline"
                  >
                    More Icons
                  </button>
                  .
                </div>
              )}
            </div>
          ) : (
            <div className="grid max-h-64 grid-cols-4 gap-x-2 gap-y-3 overflow-y-auto px-1 py-1">
              {filteredMore.map((icon) => {
                const active = isMoreVal && activeMoreSlug === icon.slug;
                const isLoading = loadingSlug === icon.slug;
                return (
                  <button
                    key={icon.slug}
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleSelectMore(icon.slug)}
                    className={`squircle-sm flex flex-col items-center gap-1.5 px-1.5 py-2 text-center transition ${
                      active
                        ? 'bg-[#FEF3C7]/70 text-[#92400E]'
                        : 'text-[#18181B] hover:bg-[#F4F4F5]'
                    }`}
                  >
                    {isLoading ? (
                      <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#D98A0F] border-t-transparent" />
                    ) : (
                      <img
                        src={`https://cdn.jsdelivr.net/npm/lucide-static@latest/icons/${icon.slug}.svg`}
                        alt={icon.slug}
                        className="h-5 w-5 shrink-0 object-contain"
                        loading="lazy"
                      />
                    )}
                    <span className="w-full truncate text-[11px] font-medium leading-tight">
                      {icon.slug}
                    </span>
                  </button>
                );
              })}

              {filteredMore.length === 0 && (
                <div className="col-span-4 py-4 text-center text-sm text-[#78716C]">
                  No icons matched "{query}".
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
