import React from 'react';

export type BrandLogoVariant = 'color' | 'white' | 'icon';

interface BrandLogoProps {
  variant?: BrandLogoVariant;
  height?: number;
  className?: string;
  style?: React.CSSProperties;
  alt?: string;
}

const SRC_MAP: Record<BrandLogoVariant, string> = {
  color: './assets/sundaily-logo.webp',
  white: './assets/sundaily-logo-white.webp',
  icon: './assets/sundaily-icon.webp',
};

export function BrandLogo({
  variant = 'color',
  height = 28,
  className = '',
  style,
  alt = '圣迪乐 Sundaily Farm',
}: BrandLogoProps) {
  return (
    <img
      src={SRC_MAP[variant]}
      alt={alt}
      height={height}
      className={className}
      style={{
        height,
        width: variant === 'icon' ? height : 'auto',
        objectFit: 'contain',
        display: 'block',
        userSelect: 'none',
        flexShrink: 0,
        borderRadius: variant === 'icon' ? Math.round(height * 0.24) : undefined,
        ...style,
      }}
    />
  );
}
