import React, { useEffect, useRef, useState } from 'react';
import { Pipette } from 'lucide-react';

interface CustomColorPickerProps {
  value: string;
  onChange: (hexWithoutHash: string) => void;
  compact?: boolean;
}

const PRESET_COLORS = [
  'ffffff', // White
  '65a30d', // Lime
  '84cc16', // Bright Lime
  'ea580c', // Orange
  'e85d4a', // Coral
  'eab308', // Amber
  '10b981', // Emerald
  '06b6d4', // Cyan
  '2563eb', // Blue
  '4f46e5', // Indigo
  '7c3aed', // Violet
  'e11d48', // Rose
  '334155', // Slate
  '000000', // Black
];

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function hsvToHex(h: number, s: number, v: number): string {
  const f = (n: number, k = (n + h / 60) % 6) =>
    v - v * s * Math.max(Math.min(k, 4 - k, 1), 0);
  const toHex = (x: number) =>
    Math.round(x * 255)
      .toString(16)
      .padStart(2, '0');
  return `${toHex(f(5))}${toHex(f(3))}${toHex(f(1))}`;
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const normalized =
    hex.toLowerCase() === 'white'
      ? 'ffffff'
      : hex.toLowerCase() === 'black'
        ? '000000'
        : hex;
  const clean = normalized.replace(/^#/, '').padEnd(6, '0').slice(0, 6);
  const r = parseInt(clean.slice(0, 2), 16) / 255 || 0;
  const g = parseInt(clean.slice(2, 4), 16) / 255 || 0;
  const b = parseInt(clean.slice(4, 6), 16) / 255 || 0;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

export const CustomColorPicker: React.FC<CustomColorPickerProps> = ({
  value,
  onChange,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const [hsv, setHsv] = useState(() => hexToHsv(value || '65a30d'));
  const rootRef = useRef<HTMLDivElement | null>(null);
  const areaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setHsv(hexToHsv(value || '65a30d'));
  }, [value]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const updateFromArea = (clientX: number, clientY: number) => {
    if (!areaRef.current) return;
    const rect = areaRef.current.getBoundingClientRect();
    const s = clamp((clientX - rect.left) / rect.width, 0, 1);
    const v = clamp(1 - (clientY - rect.top) / rect.height, 0, 1);
    const next = { ...hsv, s, v };
    setHsv(next);
    onChange(hsvToHex(next.h, next.s, next.v));
  };

  const handleAreaPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    updateFromArea(e.clientX, e.clientY);
    const move = (ev: PointerEvent) => updateFromArea(ev.clientX, ev.clientY);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const raw = value.trim().replace(/^#/, '');
  const displayHex =
    raw.toLowerCase() === 'white'
      ? 'ffffff'
      : raw.toLowerCase() === 'black'
        ? '000000'
        : raw || '65a30d';

  return (
    <div ref={rootRef} className="relative flex items-center gap-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`squircle-sm flex shrink-0 items-center justify-center border border-[#CBD5E1] bg-white p-1 shadow-2xs transition hover:border-[#10B981] focus:outline-none focus:ring-2 focus:ring-[#10B981]/20 ${
          compact ? 'h-9 w-9' : 'h-11 w-11'
        }`}
      >
        <span
          className="squircle-tile h-full w-full border border-black/10"
          style={{ backgroundColor: `#${displayHex}` }}
        />
      </button>

      <input
        type="text"
        value={raw}
        onChange={(e) => onChange(e.target.value.replace(/^#/, ''))}
        placeholder="65a30d"
        className={`squircle-sm w-full border border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A] placeholder:text-[#64748B] transition hover:border-[#94A3B8] focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/20 ${
          compact ? 'px-3 py-2 text-sm' : 'px-3.5 py-2.5 text-[15px]'
        }`}
      />

      {open && (
        <div className="absolute left-0 top-full z-50 mt-2 w-68 rounded-2xl border border-[#CFE4D8] bg-white p-3.5 shadow-[0_14px_34px_-8px_rgba(6,78,59,0.18)]">
          <div
            ref={areaRef}
            onPointerDown={handleAreaPointerDown}
            className="relative h-36 w-full cursor-crosshair overflow-hidden rounded-xl border border-[#CFE4D8]"
            style={{ backgroundColor: `hsl(${hsv.h}, 100%, 50%)` }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-white to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-black to-transparent" />
            <div
              className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
              style={{
                left: `${hsv.s * 100}%`,
                top: `${(1 - hsv.v) * 100}%`,
                backgroundColor: `#${displayHex}`,
              }}
            />
          </div>

          <div className="mt-3 flex items-center gap-2">
            <Pipette className="h-3.5 w-3.5 shrink-0 text-[#78716C]" />
            <input
              type="range"
              min={0}
              max={360}
              value={hsv.h}
              onChange={(e) => {
                const h = Number(e.target.value);
                const next = { ...hsv, h };
                setHsv(next);
                onChange(hsvToHex(h, next.s, next.v));
              }}
              className="h-2.5 w-full cursor-pointer appearance-none rounded-full"
              style={{
                background:
                  'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)',
              }}
            />
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1.5">
            {PRESET_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => {
                  onChange(hex);
                  setOpen(false);
                }}
                className={`h-6 w-6 rounded-full border transition hover:scale-110 ${
                  displayHex.toLowerCase() === hex
                    ? 'border-[#064E3B] ring-2 ring-[#10B981]/50'
                    : 'border-black/20'
                }`}
                style={{ backgroundColor: `#${hex}` }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
