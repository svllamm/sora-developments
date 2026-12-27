/**
 * Mutable scroll progress bridge shared between GSAP ScrollTrigger and R3F useFrame.
 * Lives outside React state so scrubbing never triggers React re-renders.
 */
type InvalidateListener = () => void;

const listeners = new Set<InvalidateListener>();

export const scrollState = {
  /** Home scroll progress in [0, 1] driven directly by ScrollTrigger */
  progress: 0,
  /** Current smoothed progress interpolated inside useFrame */
  smoothProgress: 0,
  /** Whether the user is currently on a route using scroll-driven camera */
  scrollDriven: true,
};

export function setHomeScrollProgress(next: number, snap = false): void {
  const clamped = Math.max(0, Math.min(1, next));
  scrollState.progress = clamped;
  if (snap) {
    scrollState.smoothProgress = clamped;
  }
  notifySceneInvalidate();
}

export function subscribeSceneInvalidate(fn: InvalidateListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function notifySceneInvalidate(): void {
  for (const fn of listeners) {
    fn();
  }
}
