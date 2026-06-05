/** Shared Framer Motion variants. Inner = slow/expo; Operator = crisp. */
export const innerEnter = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] },
};

export const operatorEnter = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  transition: { duration: 0.18, ease: "easeOut" },
};

export const breathe = {
  scale: [1, 1.015, 1],
  transition: { duration: 6, repeat: Infinity, ease: "easeInOut" },
};

export const stagger = (i, base = 0.08) => ({ delay: i * base });

export const drawerSpring = { type: "spring", stiffness: 320, damping: 34 };
