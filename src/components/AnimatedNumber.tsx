import React, { useEffect, useState } from 'react';
import { useReducedMotion, useSpring } from 'framer-motion';

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  className?: string;
  style?: React.CSSProperties;
}

export function AnimatedNumber({ value, decimals = 0, className = '', style }: AnimatedNumberProps) {
  const prefersReduced = useReducedMotion();
  const spring = useSpring(value, { stiffness: 220, damping: 28, mass: 0.8 });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(value);
      return;
    }
    spring.set(value);
  }, [value, spring, prefersReduced]);

  useEffect(() => {
    if (prefersReduced) return;
    return spring.on('change', (latest) => {
      setDisplay(latest);
    });
  }, [spring, prefersReduced]);

  const formatted = decimals > 0 ? display.toFixed(decimals) : String(Math.round(display));

  return (
    <span className={`tabular ${className}`.trim()} style={style}>
      {formatted}
    </span>
  );
}
