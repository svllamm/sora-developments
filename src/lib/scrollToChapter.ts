import type Lenis from "lenis";

let activeLenis: Lenis | null = null;

export function registerLenis(instance: Lenis | null): void {
  activeLenis = instance;
}

/**
 * Scroll reliably to a chapter element on the very first click.
 * Uses Lenis when active (desktop) so it never fights Lenis's internal scroll state,
 * and falls back cleanly to native window.scrollTo on mobile / reduced-motion.
 */
export function scrollToChapter(index: number, reducedMotion: boolean): void {
  const maxScroll = Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight
  );
  const ratio = [0, 0.25, 0.5, 0.75, 1][index] ?? 0;
  const top = Math.round(maxScroll * ratio);

  if (activeLenis) {
    // Re-measure document height in case viewport/route changed since Lenis mounted
    activeLenis.resize();
    const target = Math.round(activeLenis.limit * ratio);
    activeLenis.scrollTo(target, {
      immediate: reducedMotion,
      duration: reducedMotion ? 0 : 0.85,
      force: true,
    });
    return;
  }

  window.scrollTo({
    top,
    behavior: reducedMotion ? "auto" : "smooth",
  });
}
