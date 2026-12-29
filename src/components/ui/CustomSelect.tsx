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
        className={`squircle-sm flex w-full items-center justify-between gap-2 border border-[#E4E4E7] bg-[#FAFAFA] text-left text-[#18181B] transition hover:border-[#D4D4D8] hover:bg-white focus:border-[#D97706] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D97706]/15 ${
          compact ? 'px-2.5 py-1.5 text-sm' : 'px-3 py-2 text-sm'
        }`}
      >
        <span className="truncate font-medium">
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#71717A] transition-transform ${
            open ? 'rotate-180 text-[#D97706]' : ''
          }`}
        />
      </button>

      {open && (
        <div className="squircle absolute left-0 top-full z-50 mt-1.5 max-h-64 w-full min-w-[180px] overflow-y-auto border border-[#E4E4E7] bg-white p-1 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.14)]">
          {Object.entries(grouped).map(([groupName, items]) => (
            <div key={groupName}>
              {groupName && (
                <div className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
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
                        ? 'bg-[#FEF3C7]/70 font-semibold text-[#92400E]'
                        : 'text-[#18181B] hover:bg-[#F4F4F5]'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#D97706]" />}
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
