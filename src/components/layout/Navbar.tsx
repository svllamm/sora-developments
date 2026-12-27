"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { scrollToChapter } from "@/lib/scrollToChapter";
import { useSceneStore } from "@/store/useSceneStore";

const CHAPTER_LABELS = ["Hero", "Plan", "Extrude", "Context", "Horizon"] as const;

const ROUTE_LINKS = [
  { href: "/projects", label: "Projects" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
] as const;

export function Navbar() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const activeChapter = useSceneStore((s) => s.activeChapter);
  const reducedMotion = useSceneStore((s) => s.reducedMotion);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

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
      className={`fixed inset-x-0 top-0 z-40 text-[#EBDDD0] transition-colors duration-200 ${
        scrolled
          ? "border-b border-[#EBDDD0]/12 bg-[#1C121B]/90 backdrop-blur-md"
          : "bg-gradient-to-b from-[#1C121B]/82 via-[#1C121B]/36 to-transparent"
      }`}
    >
      <div className="safe-px mx-auto flex h-20 max-w-[1440px] items-center justify-between gap-4">
        <Link
          href="/"
          onClick={() => setMenuOpen(false)}
          className="text-[17px] font-light tracking-[0.28em] text-[#EBDDD0] uppercase transition-opacity hover:opacity-75"
          aria-label="SORA — Home"
        >
          SORA
        </Link>

        {/* Primary site navigation (desktop) — uppercase tracked, min 14px */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-8 md:flex">
          {ROUTE_LINKS.map((link) => {
            const active = isActiveRoute(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className="relative py-1 text-[14px] font-normal tracking-[0.16em] text-[#EBDDD0] uppercase transition-opacity hover:opacity-100"
                style={{ opacity: active ? 1 : 0.8 }}
              >
                {link.label}
                {active && (
                  <motion.span
                    layoutId="active-route-underline"
                    transition={{
                      duration: reducedMotion ? 0 : 0.25,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-[#F0A875]"
                  />
                )}
              </Link>
            );
          })}

          <Link
            href="/contact"
            className="ml-2 border border-[#EBDDD0]/42 px-5 py-2.5 text-[14px] font-normal tracking-[0.16em] text-[#EBDDD0] uppercase transition-colors hover:border-[#F0A875] hover:text-[#F0A875]"
          >
            Inquire
          </Link>
        </nav>

        {/* Mobile compact readout + Menu toggle */}
        <div className="flex items-center gap-3 md:hidden">
          {isHome && (
            <span className="text-[14px] font-normal tracking-[0.12em] text-[#EBDDD0]/85 uppercase tabular-nums">
              0{activeChapter} / 04
            </span>
          )}
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-menu"
            className="min-h-[40px] cursor-pointer border border-[#EBDDD0]/42 bg-[#1C121B]/65 px-3.5 text-[14px] font-normal tracking-[0.14em] text-[#EBDDD0] uppercase backdrop-blur-sm"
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
            className="safe-px border-y border-[#EBDDD0]/16 bg-[#1C121B]/95 py-4 text-[#EBDDD0] backdrop-blur-md md:hidden"
          >
            <ul className="flex flex-col divide-y divide-[#EBDDD0]/14">
              <li>
                <Link
                  href="/"
                  onClick={() => setMenuOpen(false)}
                  aria-current={isHome ? "page" : undefined}
                  className="flex min-h-[44px] items-center justify-between text-[14px] tracking-[0.16em] uppercase"
                >
                  <span>Home</span>
                  {isHome && <span className="text-[#F0A875]">Active</span>}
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
                      className="flex min-h-[44px] items-center justify-between text-[14px] tracking-[0.16em] uppercase"
                    >
                      <span>{link.label}</span>
                      {active && <span className="text-[#F0A875]">Active</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>

            {isHome && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-[#EBDDD0]/14 pt-4">
                {CHAPTER_LABELS.map((label, idx) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => jumpToChapter(idx)}
                    className={`cursor-pointer px-3 py-1.5 text-[14px] tracking-[0.12em] uppercase ${
                      activeChapter === idx
                        ? "border border-[#F0A875] text-[#F0A875]"
                        : "border border-[#EBDDD0]/25 text-[#EBDDD0]/78"
                    }`}
                  >
                    0{idx} {label}
                  </button>
                ))}
              </div>
            )}
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
