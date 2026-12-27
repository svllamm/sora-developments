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

const CHAPTER_NAV = ["Hero", "Plan", "Extrude", "Context", "Horizon"] as const;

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
        id: "home-dusk-waterfront-to-tower",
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

  const jump = (idx: number) => scrollToChapter(idx, reducedMotion);

  return (
    <main ref={containerRef} className="relative w-full text-[#EBDDD0]">
      {/* Subtle scroll hairline at very top edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-[#EBDDD0]/10"
      >
        <div
          ref={progressBarRef}
          className="h-full origin-left bg-[#F0A875]"
          style={{ transform: "scaleX(0)" }}
        />
      </div>

      {/* Minimal vertical chapter indicator (desktop right edge) */}
      <nav
        aria-label="Home chapters"
        className="fixed right-6 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-3 lg:flex"
      >
        {CHAPTER_NAV.map((label, idx) => {
          const active = activeChapter === idx;
          return (
            <button
              key={label}
              type="button"
              onClick={() => jump(idx)}
              aria-current={active ? "step" : undefined}
              aria-label={`Jump to 0${idx} ${label}`}
              className="group flex cursor-pointer items-center gap-2.5"
            >
              <span
                className={`text-[12px] tracking-[0.18em] uppercase transition-opacity ${
                  active
                    ? "text-[#F0A875] opacity-100"
                    : "text-[#EBDDD0]/70 opacity-0 group-hover:opacity-100"
                }`}
              >
                {label}
              </span>
              <span
                className="h-7 w-[2px] transition-colors duration-200"
                style={{
                  backgroundColor: active ? "#F0A875" : "rgba(235, 221, 208, 0.24)",
                }}
              />
            </button>
          );
        })}
      </nav>

      {/* 00 HERO — Full lit tower at dusk on RIGHT with sky clouds, skyline, street & water */}
      <section
        id="chapter-0"
        aria-label="Hero — Sora One at Dusk"
        className="safe-px relative flex min-h-dvh scroll-mt-0 flex-col justify-between pt-28 pb-7 md:pt-32 md:pb-9"
      >
        {/* Soft left radial scrim so light display typography always reads razor sharp over dusk sky */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-y-0 left-0 -z-10 hidden w-[56%] bg-gradient-to-r from-[#1C121B]/82 via-[#1C121B]/38 to-transparent md:block"
        />

        <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-end md:justify-center">
          <div className="max-w-xl pb-8 md:pb-0">
            {/* Dash + uppercase label */}
            <div className="flex items-center gap-3.5">
              <span aria-hidden="true" className="h-px w-8 bg-[#F0A875]" />
              <p className="text-[12px] font-normal tracking-[0.22em] text-[#EBDDD0]/82 uppercase">
                {towerProject.location} · Flagship Residence
              </p>
            </div>

            {/* Light Hanken Grotesk 200-300 display headline */}
            <h1 className="font-display mt-5 text-[clamp(2.6rem,5.2vw,4.7rem)] leading-[1.04] font-extralight text-[#EBDDD0]">
              Quiet architecture,
              <br />
              lit from within.
            </h1>

            {/* Concise 2-line supporting copy */}
            <p className="mt-5 max-w-md text-[15px] leading-[1.6] font-normal text-[#EBDDD0]/80 md:text-[16px]">
              Fourteen limestone levels along the east promenade. Explore every floor
              plate, view, and residence before handover.
            </p>

            {/* Primary solid button + secondary hairline outline button */}
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/projects/sora-one"
                className="inline-flex min-h-[46px] items-center justify-center bg-[#EBDDD0] px-7 text-[12px] font-medium tracking-[0.18em] text-[#1C121B] uppercase transition-colors hover:bg-[#F0A875] hover:text-[#1C121B]"
              >
                Explore Sora One
              </Link>
              <button
                type="button"
                onClick={() => jump(1)}
                className="inline-flex min-h-[46px] cursor-pointer items-center justify-center border border-[#EBDDD0]/40 bg-transparent px-7 text-[12px] font-normal tracking-[0.18em] text-[#EBDDD0] uppercase transition-colors hover:border-[#F0A875] hover:text-[#F0A875]"
              >
                Start from plan
              </button>
            </div>
          </div>
        </div>

        {/* Bottom hairline feature bar */}
        <div className="mx-auto w-full max-w-[1440px]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#EBDDD0]/18 pt-4 text-[12px] font-normal tracking-[0.18em] text-[#EBDDD0]/78 uppercase tabular-nums">
            <span>{towerProject.floors.length} Calibrated Levels</span>
            <span aria-hidden="true" className="text-[#F0A875]">·</span>
            <span>Interactive Floor Explorer</span>
            <span aria-hidden="true" className="text-[#F0A875]">·</span>
            <span>Delivery 2027</span>
          </div>
        </div>
      </section>

      {/* 01 PLAN — Glowing apricot floorplan lines on deep dark plum #1C121B */}
      <section
        id="chapter-1"
        aria-label="Chapter 01 — Floorplan"
        className="safe-px relative flex min-h-dvh scroll-mt-0 flex-col justify-between pt-28 pb-9 md:pb-12"
      >
        <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-between">
          <div className="max-w-xl">
            <div className="flex items-center gap-3.5">
              <span aria-hidden="true" className="h-px w-8 bg-[#F0A875]" />
              <p className="text-[12px] font-normal tracking-[0.22em] text-[#EBDDD0]/82 uppercase tabular-nums">
                01 / Plan — {towerProject.name}
              </p>
            </div>
            <h2 className="font-display mt-4 text-[clamp(2.4rem,4.6vw,4.15rem)] leading-[1.03] font-extralight text-[#EBDDD0]">
              From a single
              <br />
              drawn plane.
            </h2>
          </div>

          <div className="flex flex-col items-start justify-between gap-5 border-t border-[#EBDDD0]/20 pt-5 md:flex-row md:items-end">
            <div className="flex flex-wrap gap-x-8 gap-y-2.5 text-[14px] text-[#EBDDD0] tabular-nums">
              <div>
                <div className="text-[12px] tracking-[0.14em] text-[#EBDDD0]/68 uppercase">Location</div>
                <div className="mt-0.5 font-normal">{towerProject.location}</div>
              </div>
              <div>
                <div className="text-[12px] tracking-[0.14em] text-[#EBDDD0]/68 uppercase">Levels</div>
                <div className="mt-0.5 font-normal">{towerProject.floors.length} Floors</div>
              </div>
              <div>
                <div className="text-[12px] tracking-[0.14em] text-[#EBDDD0]/68 uppercase">Height</div>
                <div className="mt-0.5 font-normal">{towerProject.heightMeters} m</div>
              </div>
              <div>
                <div className="text-[12px] tracking-[0.14em] text-[#EBDDD0]/68 uppercase">Gross Area</div>
                <div className="mt-0.5 font-normal">{towerProject.totalAreaSqm}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => jump(2)}
              className="cursor-pointer border border-[#F0A875]/70 bg-transparent px-6 py-3 text-[12px] font-normal tracking-[0.18em] text-[#F0A875] uppercase transition-colors hover:bg-[#F0A875] hover:text-[#1C121B]"
            >
              Extrude tower
            </button>
          </div>
        </div>
      </section>

      {/* 02 EXTRUSION */}
      <section
        id="chapter-2"
        aria-label="Chapter 02 — Extrusion"
        className="safe-px relative flex min-h-dvh scroll-mt-0 items-end pt-24 pb-10 md:items-center md:py-24"
      >
        <div className="mx-auto w-full max-w-[1440px]">
          <div className="max-w-md border-l border-[#F0A875] bg-[#1C121B]/72 p-6 backdrop-blur-md md:p-9">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-px w-6 bg-[#F0A875]" />
              <p className="text-[12px] font-normal tracking-[0.22em] text-[#EBDDD0]/82 uppercase tabular-nums">
                02 / Extrusion
              </p>
            </div>
            <h2 className="font-display mt-4 text-[clamp(2rem,3.4vw,3rem)] leading-[1.05] font-extralight text-[#EBDDD0]">
              Form rises
              <br />
              level by level.
            </h2>
            <p className="mt-4 text-[14px] leading-[1.65] font-normal text-[#EBDDD0]/80 md:text-[15px]">
              Fourteen calibrated floor plates lift from a limestone podium around a rigid
              central core. Two subtle upper setbacks lighten the silhouette while opening
              private terraces to the horizon.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#EBDDD0]/16 pt-4 text-[14px] text-[#EBDDD0] tabular-nums">
              <div>
                <div className="font-normal">4 Units / Plate</div>
                <div className="text-[#EBDDD0]/68">Typical residential</div>
              </div>
              <div>
                <div className="font-normal">2 Setbacks</div>
                <div className="text-[#EBDDD0]/68">Levels 07 &amp; 11</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 03 CONTEXT */}
      <section
        id="chapter-3"
        aria-label="Chapter 03 — Massing and Context"
        className="safe-px relative flex min-h-dvh scroll-mt-0 items-end pt-24 pb-10 md:items-center md:py-24"
      >
        <div className="mx-auto flex w-full max-w-[1440px] justify-end">
          <div className="max-w-md border-r border-[#F0A875] bg-[#1C121B]/72 p-6 text-left backdrop-blur-md md:p-9">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-px w-6 bg-[#F0A875]" />
              <p className="text-[12px] font-normal tracking-[0.22em] text-[#EBDDD0]/82 uppercase tabular-nums">
                03 / Context
              </p>
            </div>
            <h2 className="font-display mt-4 text-[clamp(2rem,3.4vw,3rem)] leading-[1.05] font-extralight text-[#EBDDD0]">
              Anchored in
              <br />
              urban light.
            </h2>
            <p className="mt-4 text-[14px] leading-[1.65] font-normal text-[#EBDDD0]/80 md:text-[15px]">
              Surrounding low-rise blocks, a distant city skyline, and the quiet waterfront
              promenade establish human scale. Evening light spills from every elevation
              across the bay below.
            </p>
            <div className="mt-6 border-t border-[#EBDDD0]/16 pt-4 text-[12px] font-normal tracking-[0.18em] text-[#EBDDD0]/78 uppercase tabular-nums">
              New Cairo · Est. Completion 2027
            </div>
          </div>
        </div>
      </section>

      {/* 04 HORIZON & CTA */}
      <section
        id="chapter-4"
        aria-label="Chapter 04 — Horizon"
        className="safe-px relative flex min-h-dvh scroll-mt-0 flex-col justify-end pt-24 pb-9 md:pb-16"
      >
        <div className="mx-auto w-full max-w-[1440px]">
          <div className="max-w-xl border border-[#EBDDD0]/20 bg-[#1C121B]/76 p-6 backdrop-blur-md md:p-10">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-px w-7 bg-[#F0A875]" />
              <p className="text-[12px] font-normal tracking-[0.22em] text-[#EBDDD0]/82 uppercase tabular-nums">
                04 / Horizon — {towerProject.code}
              </p>
            </div>
            <h2 className="font-display mt-4 text-[clamp(2.2rem,3.8vw,3.35rem)] leading-[1.04] font-extralight text-[#EBDDD0]">
              Architecture held
              <br />
              in quiet balance.
            </h2>
            <p className="mt-4 max-w-lg text-[14px] leading-[1.65] font-normal text-[#EBDDD0]/80 md:text-[15px]">
              Step inside Sora One to rotate the building, explore individual floor plates
              from L1 to L14, and review residence layouts and live availability.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <Link
                href="/projects/sora-one"
                className="inline-flex min-h-[46px] items-center justify-center bg-[#EBDDD0] px-7 text-[12px] font-medium tracking-[0.18em] text-[#1C121B] uppercase transition-colors hover:bg-[#F0A875] hover:text-[#1C121B]"
              >
                Explore residences
              </Link>
              <button
                type="button"
                onClick={() => jump(0)}
                className="inline-flex min-h-[46px] cursor-pointer items-center justify-center border border-[#EBDDD0]/40 bg-transparent px-7 text-[12px] font-normal tracking-[0.18em] text-[#EBDDD0] uppercase transition-colors hover:border-[#F0A875] hover:text-[#F0A875]"
              >
                Replay from hero
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
