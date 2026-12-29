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
        className={`squircle-sm flex w-full items-center justify-between gap-2 border border-[#CFE4D8] bg-[#F8FCFA] text-left text-[#0F1F18] transition hover:border-[#10B981] hover:bg-white focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/20 ${
          compact ? 'px-3 py-2 text-sm' : 'px-3.5 py-2.5 text-[15px]'
        }`}
      >
        <span className="truncate font-medium">
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#527362] transition-transform ${
            open ? 'rotate-180 text-[#059669]' : ''
          }`}
        />
      </button>

      {open && (
        <div className="squircle absolute left-0 top-full z-50 mt-1.5 max-h-68 w-full min-w-[200px] overflow-y-auto border border-[#CFE4D8] bg-white p-1.5 shadow-[0_14px_34px_-8px_rgba(6,78,59,0.16)]">
          {Object.entries(grouped).map(([groupName, items]) => (
            <div key={groupName}>
              {groupName && (
                <div className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-[#527362]">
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
                    className={`squircle-sm flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition ${
                      isSelected
                        ? 'bg-[#DCFCE7] font-semibold text-[#065F46]'
                        : 'text-[#0F1F18] hover:bg-[#ECFDF5] hover:text-[#064E3B]'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="h-4 w-4 shrink-0 text-[#059669]" />}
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
