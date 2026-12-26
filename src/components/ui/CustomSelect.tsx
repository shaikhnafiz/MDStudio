import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  group?: string;
}

interface CustomSelectProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  compact?: boolean;
}

export const CustomSelect: React.FC<CustomSelectProps> = ({
  value,
  options,
  onChange,
  placeholder = 'Select...',
  className = '',
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const selected = options.find((o) => o.value === value);

  // Group options if any have a group property
  const hasGroups = options.some((o) => o.group);
  const grouped = hasGroups
    ? options.reduce<Record<string, SelectOption[]>>((acc, opt) => {
        const g = opt.group || 'Options';
        if (!acc[g]) acc[g] = [];
        acc[g].push(opt);
        return acc;
      }, {})
    : { '': options };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`squircle-sm flex w-full items-center justify-between gap-2 border border-[#DDD4C0] bg-[#FCF9F0] text-left text-[#1C1917] transition hover:border-[#C9BFA6] focus:border-[#D98A0F] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F6A612]/25 ${
          compact ? 'px-2.5 py-1.5 text-sm' : 'px-3 py-2 text-base'
        }`}
      >
        <span className="truncate font-medium">
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#78716C] transition-transform ${
            open ? 'rotate-180 text-[#B4690E]' : ''
          }`}
        />
      </button>

      {open && (
        <div className="squircle absolute left-0 top-full z-50 mt-1.5 max-h-64 w-full min-w-[180px] overflow-y-auto border border-[#DFD6BF] bg-[#FCF9F0] p-1 shadow-xl">
          {Object.entries(grouped).map(([groupName, items]) => (
            <div key={groupName}>
              {groupName && (
                <div className="px-2.5 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-[#8C8474]">
                  {groupName}
                </div>
              )}
              {items.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`squircle-sm flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-sm transition ${
                      isSelected
                        ? 'bg-[#FEF3C7] font-semibold text-[#90620A]'
                        : 'text-[#292524] hover:bg-[#EFE8D5]'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#B4690E]" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
