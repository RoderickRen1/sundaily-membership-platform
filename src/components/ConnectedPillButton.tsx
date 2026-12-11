import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { SPRING_TACTILE } from '../styles/motion';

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
  disabled,
  ...rest
}: ConnectedPillButtonProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <motion.button
      type="button"
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.965 }}
      transition={SPRING_TACTILE}
      onHoverStart={() => !disabled && setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      className={`connected-pill-btn ${size === 'sm' ? 'size-sm' : ''} ${className}`}
      {...(rest as React.ComponentPropsWithoutRef<typeof motion.button>)}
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
          fill={hovered && !disabled ? '#2C2A28' : '#18181A'}
        />
      </svg>
      <motion.span
        className="connected-pill-circle"
        aria-hidden="true"
        animate={hovered && !disabled ? { x: 3, scale: 1.05 } : { x: 0, scale: 1 }}
        transition={SPRING_TACTILE}
        style={{
          background: hovered && !disabled ? 'var(--brand-orange)' : 'var(--obsidian-pill-bg)',
        }}
      >
        {icon ?? <ChevronRight size={size === 'sm' ? 16 : 18} strokeWidth={2.2} />}
      </motion.span>
    </motion.button>
  );
}
