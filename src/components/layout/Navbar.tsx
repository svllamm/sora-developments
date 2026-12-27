"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { scrollToChapter } from "@/lib/scrollToChapter";
import { useSceneStore } from "@/store/useSceneStore";

const CHAPTER_LABELS = ["Plan", "Extrude", "Context", "Horizon"] as const;

const ROUTE_LINKS = [
  { href: "/projects", label: "Projects" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
] as const;

export function Navbar() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const isSoraGolden = isHome || pathname === "/projects/sora-one";
  const activeChapter = useSceneStore((s) => s.activeChapter);
  const reducedMotion = useSceneStore((s) => s.reducedMotion);
  const [menuOpen, setMenuOpen] = useState(false);

  const jumpToChapter = (index: number) => {
    setMenuOpen(false);
    scrollToChapter(index, reducedMotion);
  };

  const isActiveRoute = (href: string) =>
    href === "/projects"
      ? pathname.startsWith("/projects")
      : pathname === href;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 border-b border-hairline backdrop-blur-md ${
        isSoraGolden
          ? "theme-sora-golden border-[#32212F]/20 bg-[#EBDDD0]/88 text-[#32212F]"
          : "bg-paper/90"
      }`}
    >
      <div className="safe-px mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4">
        <Link
          href="/"
          onClick={() => setMenuOpen(false)}
          className="text-[16px] font-semibold tracking-[0.2em] text-ink uppercase transition-opacity hover:opacity-70"
          aria-label="SORA — Home"
        >
          SORA
        </Link>

        {/* Home chapter strip (desktop large screens only) */}
        {isHome && (
          <nav
            aria-label="Home chapters"
            className="hidden items-center gap-6 lg:flex"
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
        )}

        {/* Primary site navigation (desktop) */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
          {ROUTE_LINKS.map((link) => {
            const active = isActiveRoute(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className="relative py-1 text-[14px] font-medium text-ink transition-opacity hover:opacity-100"
                style={{ opacity: active ? 1 : 0.72 }}
              >
                {link.label}
                {active && (
                  <motion.span
                    layoutId="active-route-underline"
                    transition={{
                      duration: reducedMotion ? 0 : 0.25,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="pointer-events-none absolute inset-x-0 -bottom-px h-[1.5px] bg-ink"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Mobile compact readout + Menu toggle */}
        <div className="flex items-center gap-3 md:hidden">
          {isHome && (
            <span className="text-[14px] font-medium text-ink tabular-nums">
              0{activeChapter + 1} / 04
            </span>
          )}
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-menu"
            className="min-h-[40px] cursor-pointer border border-ink bg-white px-3 text-[14px] font-medium text-ink"
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
        </div>
      </div>

      {/* Mobile slide-down menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            id="mobile-nav-menu"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, y: reducedMotion ? 0 : -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : -8 }}
            transition={{ duration: reducedMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="safe-px border-t border-ink bg-paper py-3 md:hidden"
          >
            <ul className="flex flex-col divide-y divide-hairline">
              <li>
                <Link
                  href="/"
                  onClick={() => setMenuOpen(false)}
                  aria-current={isHome ? "page" : undefined}
                  className="flex min-h-[44px] items-center justify-between text-[16px] font-medium text-ink"
                >
                  <span>Home</span>
                  {isHome && <span className="text-[14px]">Active</span>}
                </Link>
              </li>
              {ROUTE_LINKS.map((link) => {
                const active = isActiveRoute(link.href);
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      onClick={() => setMenuOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className="flex min-h-[44px] items-center justify-between text-[16px] font-medium text-ink"
                    >
                      <span>{link.label}</span>
                      {active && <span className="text-[14px]">Active</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
