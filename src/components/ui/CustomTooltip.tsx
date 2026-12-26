import React, { useState } from 'react';

interface CustomTooltipProps {
  label: string;
  children: React.ReactNode;
  position?: 'top' | 'bottom';
}

export const CustomTooltip: React.FC<CustomTooltipProps> = ({
  label,
  children,
  position = 'top',
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && label && (
        <span
          role="tooltip"
          className={`pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-lg border border-[#DFD6BF] bg-[#FCF9F0] px-2.5 py-1 text-xs font-semibold text-[#292524] shadow-md ${
            position === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          }`}
        >
          {label}
        </span>
      )}
    </span>
  );
};
