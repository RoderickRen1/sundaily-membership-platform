export const SPRING_PILL = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 36,
  mass: 0.8,
};

export const SPRING_SHEET = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 30,
  mass: 0.9,
};

export const SPRING_TACTILE = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 28,
  mass: 0.65,
};

export const EASE_IOS = [0.22, 1, 0.36, 1] as const;

export const PAGE_TRANSITION = {
  enter: { duration: 0.24, ease: EASE_IOS },
  exit: { duration: 0.15, ease: EASE_IOS },
};

export const BENTO_CONTAINER = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.045,
    },
  },
};

export const BENTO_ITEM = {
  hidden: { opacity: 0, y: 10 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: EASE_IOS },
  },
};
