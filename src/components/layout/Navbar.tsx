"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { scrollToChapter } from "@/lib/scrollToChapter";
import { useSceneStore } from "@/store/useSceneStore";

const CHAPTER_LABELS = ["Plan", "Extrude", "Context", "Horizon"] as const;

export function Navbar() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const activeChapter = useSceneStore((s) => s.activeChapter);
  const reducedMotion = useSceneStore((s) => s.reducedMotion);

  const jumpToChapter = (index: number) => {
    scrollToChapter(index, reducedMotion);
  };

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-hairline bg-paper/85 backdrop-blur-sm">
      <div className="safe-px mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4">
        <Link
          href="/"
          className="text-[16px] font-semibold tracking-[0.2em] text-ink uppercase transition-opacity hover:opacity-70"
          aria-label="SORA — Home"
        >
          SORA
        </Link>

        {isHome ? (
          <>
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
                        transition={{
                          duration: reducedMotion ? 0 : 0.25,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="pointer-events-none absolute inset-x-0 -bottom-px h-[1.5px] bg-ink"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-3 text-[14px] font-medium text-ink tabular-nums">
              <span className="md:hidden">
                0{activeChapter + 1} / 04 · {CHAPTER_LABELS[activeChapter]}
              </span>
              <Link
                href="/projects/sora-one"
                className="border border-ink bg-ink px-3 py-1.5 text-[14px] text-white transition-colors hover:bg-white hover:text-ink"
              >
                Sora One
              </Link>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-4 text-[14px] font-medium text-ink">
            <Link
              href="/"
              className="border border-ink bg-white px-3 py-1.5 text-[14px] text-ink transition-colors hover:bg-ink hover:text-white"
            >
              Back to Home
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
