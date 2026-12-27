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
  const el = document.getElementById(`chapter-${index}`);
  const maxScroll = Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight
  );
  const top =
    index === 3
      ? maxScroll
      : el
      ? Math.min(maxScroll, Math.max(0, el.getBoundingClientRect().top + window.scrollY))
      : Math.round(maxScroll * ([0, 1 / 3, 2 / 3, 1][index] ?? 0));

  if (activeLenis) {
    activeLenis.scrollTo(top, {
      immediate: reducedMotion,
      duration: reducedMotion ? 0 : 0.9,
      force: true,
    });
    return;
  }

  window.scrollTo({
    top,
    behavior: reducedMotion ? "auto" : "smooth",
  });
}
