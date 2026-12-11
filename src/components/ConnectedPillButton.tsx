import React from 'react';
import { ChevronRight } from 'lucide-react';

interface ConnectedPillButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  size?: 'md' | 'sm';
  icon?: React.ReactNode;
}

export function ConnectedPillButton({
  label,
  size = 'md',
  icon,
  className = '',
  ...rest
}: ConnectedPillButtonProps) {
  return (
    <button
      type="button"
      className={`connected-pill-btn ${size === 'sm' ? 'size-sm' : ''} ${className}`}
      {...rest}
    >
      <span className="connected-pill-body">{label}</span>
      <svg
        className="connected-pill-bridge"
        viewBox="0 0 12 20"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M0 0C3 4 9 4 12 0V20C9 16 3 16 0 20V0Z"
          fill="#18181A"
        />
      </svg>
      <span className="connected-pill-circle" aria-hidden="true">
        {icon ?? <ChevronRight size={size === 'sm' ? 16 : 18} strokeWidth={2.2} />}
      </span>
    </button>
  );
}
