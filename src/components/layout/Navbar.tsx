"use client";

import { motion } from "framer-motion";
import { useSceneStore } from "@/store/useSceneStore";

const CHAPTER_LABELS = ["Plan", "Extrude", "Context", "Horizon"] as const;

export function Navbar() {
  const activeChapter = useSceneStore((s) => s.activeChapter);
  const reducedMotion = useSceneStore((s) => s.reducedMotion);

  const jumpToChapter = (index: number) => {
    const targetEl = document.getElementById(`chapter-${index}`);
    if (targetEl) {
      targetEl.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "start",
      });
      return;
    }
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const ratios = [0, 1 / 3, 2 / 3, 1];
    window.scrollTo({
      top: Math.round(maxScroll * (ratios[index] ?? 0)),
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-hairline bg-paper/80 backdrop-blur-sm">
      <div className="safe-px mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => jumpToChapter(0)}
          className="cursor-pointer text-[16px] font-semibold tracking-[0.2em] text-ink uppercase transition-opacity hover:opacity-70"
          aria-label="SORA — Back to top"
        >
          SORA
        </button>

        {/* Desktop chapter navigation (Phase 1A Home) */}
        <nav
          aria-label="Home chapters"
          className="hidden items-center gap-7 md:flex"
        >
          {CHAPTER_LABELS.map((label, idx) => {
            const active = activeChapter === idx;
            return (
              <button
                key={label}
                type="button"
                onClick={() => jumpToChapter(idx)}
                aria-current={active ? "step" : undefined}
                className="relative cursor-pointer py-1 text-[14px] font-medium text-ink transition-opacity hover:opacity-100"
                style={{ opacity: active ? 1 : 0.62 }}
              >
                <span className="tabular-nums mr-1.5">0{idx + 1}</span>
                <span>{label}</span>
                {active && (
                  <motion.span
                    layoutId="active-chapter-underline"
                    transition={{ duration: reducedMotion ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-x-0 -bottom-px h-[1.5px] bg-ink"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Mobile compact readout + next-phase indicator */}
        <div className="flex items-center gap-4 text-[14px] font-medium text-ink tabular-nums">
          <span className="md:hidden">
            0{activeChapter + 1} / 04 · {CHAPTER_LABELS[activeChapter]}
          </span>
          <span className="hidden border border-ink px-2.5 py-1 text-[14px] text-ink sm:inline-block">
            Tower Study · 1A
          </span>
        </div>
      </div>
    </header>
  );
}
