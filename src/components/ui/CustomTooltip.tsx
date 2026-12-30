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
      onMouseDown={() => setVisible(false)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && label && (
        <span
          role="tooltip"
          className={`pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-lg border border-[#A7F3D0] bg-white px-3 py-1.5 text-xs font-semibold text-[#064E3B] shadow-[0_8px_22px_-4px_rgba(6,78,59,0.2)] ${
            position === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
        >
          {label}
        </span>
      )}
    </span>
  );
};
