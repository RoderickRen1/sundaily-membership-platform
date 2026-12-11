import React from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import { SPRING_PILL } from '../styles/motion';

export interface SegmentedOption<T extends string> {
  value: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
}

interface SegmentedGlassProps<T extends string> {
  layoutId: string;
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  role?: 'tablist' | 'group';
  compact?: boolean;
}

export function SegmentedGlass<T extends string>({
  layoutId,
  options,
  value,
  onChange,
  ariaLabel,
  role = 'tablist',
  compact = false,
}: SegmentedGlassProps<T>) {
  return (
    <LayoutGroup id={layoutId}>
    <div className="segmented-glass" role={role} aria-label={ariaLabel}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role={role === 'tablist' ? 'tab' : undefined}
            aria-selected={role === 'tablist' ? active : undefined}
            aria-pressed={role === 'group' ? active : undefined}
            className={`segmented-btn ${active ? 'active' : ''}`}
            style={{
              position: 'relative',
              background: 'transparent',
              boxShadow: 'none',
              padding: compact ? '6px 12px' : '8px 16px',
              fontSize: compact ? 12.5 : 13.5,
            }}
            onClick={() => onChange(opt.value)}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_PILL}
                className="segmented-active-bg"
                aria-hidden="true"
              />
            )}
            <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {opt.icon}
              {opt.label}
            </span>
          </button>
        );
      })}
    </div>
    </LayoutGroup>
  );
}
