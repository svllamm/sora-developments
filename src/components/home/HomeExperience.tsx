"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { towerProject } from "@/data/projects/tower";
import { setHomeScrollProgress } from "@/lib/scrollRef";
import { scrollToChapter } from "@/lib/scrollToChapter";
import { useSceneStore } from "@/store/useSceneStore";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export function HomeExperience() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useSceneStore((s) => s.reducedMotion);
  const activeChapter = useSceneStore((s) => s.activeChapter);
  const setRouteMode = useSceneStore((s) => s.setRouteMode);

  useEffect(() => {
    setRouteMode("home");
    setHomeScrollProgress(0, true);
  }, [setRouteMode]);

  useGSAP(
    () => {
      const container = containerRef.current;
      if (!container) return;

      ScrollTrigger.config({ ignoreMobileResize: true });

      const trigger = ScrollTrigger.create({
        id: "home-floorplan-to-tower",
        trigger: container,
        start: "top top",
        end: "bottom bottom",
        scrub: reducedMotion ? false : true,
        onUpdate: (self) => {
          setHomeScrollProgress(self.progress, reducedMotion);
          if (progressBarRef.current) {
            progressBarRef.current.style.transform = `scaleX(${self.progress.toFixed(4)})`;
          }
        },
        onRefresh: (self) => {
          setHomeScrollProgress(self.progress, true);
          if (progressBarRef.current) {
            progressBarRef.current.style.transform = `scaleX(${self.progress.toFixed(4)})`;
          }
        },
      });

      return () => {
        trigger.kill();
      };
    },
    { scope: containerRef, dependencies: [reducedMotion], revertOnUpdate: true }
  );

  const scrollToTop = () => {
    scrollToChapter(0, reducedMotion);
  };

  const scrollToNext = () => {
    scrollToChapter(1, reducedMotion);
  };

  return (
    <main ref={containerRef} className="relative w-full">
      {/* Top scroll progress hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-16 z-40 h-[2px] bg-hairline"
      >
        <div
          ref={progressBarRef}
          className="h-full origin-left bg-ink"
          style={{ transform: "scaleX(0)" }}
        />
      </div>

      {/* Subtle desktop vertical chapter indicator */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed right-6 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-3 lg:flex"
      >
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-8 w-[2px] transition-colors duration-200"
            style={{
              backgroundColor:
                activeChapter === idx ? "#0A0A0A" : "rgba(10, 10, 10, 0.18)",
            }}
          />
        ))}
      </div>

      {/* CHAPTER 01 — PLAN (0.00) */}
      <section
        id="chapter-0"
        aria-label="Chapter 01 — Floorplan"
        className="safe-px relative flex min-h-dvh scroll-mt-0 flex-col justify-between pt-24 pb-8 md:pt-28 md:pb-12"
      >
        <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-between">
          <div className="max-w-3xl bg-paper/75 py-2 pr-4 backdrop-blur-[2px] md:bg-transparent md:py-0 md:backdrop-blur-none">
            <p className="mb-3 text-[14px] font-medium tracking-[0.14em] text-ink uppercase tabular-nums">
              01 / Plan — {towerProject.name}
            </p>
            <h1 className="font-display text-[clamp(3.15rem,9vw,7.75rem)] leading-[0.94] text-ink">
              From a single
              <br />
              drawn plane.
            </h1>
          </div>

          <div className="flex flex-col items-start justify-between gap-5 border-t border-hairline-strong bg-paper/85 pt-4 backdrop-blur-[2px] md:flex-row md:items-end md:bg-transparent md:pt-5 md:backdrop-blur-none">
            <div className="flex flex-wrap gap-x-7 gap-y-2.5 text-[14px] text-ink tabular-nums">
              <div>
                <div className="text-ink-strong">Location</div>
                <div className="font-semibold">{towerProject.location}</div>
              </div>
              <div>
                <div className="text-ink-strong">Levels</div>
                <div className="font-semibold">{towerProject.floors.length} Floors</div>
              </div>
              <div>
                <div className="text-ink-strong">Height</div>
                <div className="font-semibold">{towerProject.heightMeters} m</div>
              </div>
              <div>
                <div className="text-ink-strong">Gross Area</div>
                <div className="font-semibold">{towerProject.totalAreaSqm}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={scrollToNext}
              className="cursor-pointer border border-ink bg-ink px-5 py-3 text-[14px] font-medium text-white transition-colors hover:bg-white hover:text-ink"
            >
              Scroll to extrude
            </button>
          </div>
        </div>
      </section>

      {/* CHAPTER 02 — EXTRUSION (0.33) */}
      <section
        id="chapter-1"
        aria-label="Chapter 02 — Extrusion"
        className="safe-px relative flex min-h-dvh scroll-mt-0 items-end pt-24 pb-10 md:items-center md:py-24"
      >
        <div className="mx-auto w-full max-w-[1440px]">
          <div className="max-w-md border-l-2 border-ink bg-paper/90 p-5 backdrop-blur-sm md:p-8">
            <p className="mb-2.5 text-[14px] font-medium tracking-[0.14em] text-ink uppercase tabular-nums">
              02 / Extrusion
            </p>
            <h2 className="font-display text-[clamp(2.35rem,5.2vw,4.5rem)] leading-[0.98] text-ink">
              Form rises
              <br />
              level by level.
            </h2>
            <p className="mt-4 text-[14px] leading-relaxed text-ink-strong md:mt-5 md:text-[15px]">
              Fourteen calibrated floor plates lift from a limestone podium around a rigid
              central core. Two subtle upper setbacks lighten the silhouette while opening
              private terraces to the horizon.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-4 border-t border-hairline pt-3.5 text-[14px] text-ink tabular-nums">
              <div>
                <div className="font-semibold">4 Units / Plate</div>
                <div>Typical residential</div>
              </div>
              <div>
                <div className="font-semibold">2 Setbacks</div>
                <div>Levels 07 &amp; 11</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CHAPTER 03 — MASSING & CONTEXT (0.67) */}
      <section
        id="chapter-2"
        aria-label="Chapter 03 — Massing and Context"
        className="safe-px relative flex min-h-dvh scroll-mt-0 items-end pt-24 pb-10 md:items-center md:py-24"
      >
        <div className="mx-auto flex w-full max-w-[1440px] justify-end">
          <div className="max-w-md border-r-2 border-ink bg-paper/90 p-5 text-left backdrop-blur-sm md:p-8">
            <p className="mb-2.5 text-[14px] font-medium tracking-[0.14em] text-ink uppercase tabular-nums">
              03 / Context
            </p>
            <h2 className="font-display text-[clamp(2.35rem,5.2vw,4.5rem)] leading-[0.98] text-ink">
              Anchored in
              <br />
              urban light.
            </h2>
            <p className="mt-4 text-[14px] leading-relaxed text-ink-strong md:mt-5 md:text-[15px]">
              Surrounding low-rise blocks and landscaped courts frame clear human
              proportion. Shifting daylight moves across every elevation, bringing natural
              brightness deep into living spaces from morning to dusk.
            </p>
            <div className="mt-5 border-t border-hairline pt-3.5 text-[14px] font-medium text-ink tabular-nums">
              New Cairo · Est. Completion 2027
            </div>
          </div>
        </div>
      </section>

      {/* CHAPTER 04 — HORIZON & CTA (1.00) */}
      <section
        id="chapter-3"
        aria-label="Chapter 04 — Horizon"
        className="safe-px relative flex min-h-dvh scroll-mt-0 flex-col justify-end pt-24 pb-8 md:pb-16"
      >
        <div className="mx-auto w-full max-w-[1440px]">
          <div className="max-w-xl border border-ink bg-paper/92 p-5 backdrop-blur-sm md:p-9">
            <p className="mb-2 text-[14px] font-medium tracking-[0.14em] text-ink uppercase tabular-nums">
              04 / Horizon — {towerProject.code}
            </p>
            <h2 className="font-display text-[clamp(2.45rem,5.8vw,4.9rem)] leading-[0.96] text-ink">
              Architecture held
              <br />
              in quiet balance.
            </h2>
            <p className="mt-3.5 max-w-lg text-[14px] leading-relaxed text-ink-strong md:mt-4 md:text-[15px]">
              Step inside Sora One to rotate the building, explore individual floor plates
              from L1 to L14, and review residence layouts and live availability.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3 md:mt-7 md:gap-4">
              <Link
                href="/projects/sora-one"
                className="border border-ink bg-ink px-5 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-white hover:text-ink md:px-6 md:py-3"
              >
                Explore residences
              </Link>
              <button
                type="button"
                onClick={scrollToTop}
                className="cursor-pointer border border-ink bg-white px-5 py-2.5 text-[14px] font-medium text-ink transition-colors hover:bg-ink hover:text-white md:px-6 md:py-3"
              >
                Replay from plan
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
