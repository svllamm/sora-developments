"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useSceneStore } from "@/store/useSceneStore";

const PRINCIPLES = [
  {
    index: "01",
    title: "Proportion",
    body: "Every floor plate begins with structural clarity and generous ceiling heights before ornament is ever considered.",
  },
  {
    index: "02",
    title: "Daylight",
    body: "Stepped massing, deep balconies, and recessed glazing calibrate solar gain across New Cairo seasons.",
  },
  {
    index: "03",
    title: "Material honesty",
    body: "Limestone spandrels, dark anodized frames, and frosted glass age gracefully under desert light.",
  },
] as const;

export function AboutView() {
  const setRouteMode = useSceneStore((s) => s.setRouteMode);

  useEffect(() => {
    setRouteMode("about");
  }, [setRouteMode]);

  return (
    <main className="relative w-full">
      {/* SECTION 1 — Dark Dusk Hero over exploded 3D wireframe study (borderless left copy) */}
      <section className="safe-px relative flex min-h-dvh w-full items-end overflow-hidden pt-28 pb-14 text-[#EBDDD0] md:items-center md:py-28">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 -z-10 hidden w-[58%] bg-gradient-to-r from-[#1C121B]/92 via-[#1C121B]/66 to-transparent md:block"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[56%] bg-gradient-to-t from-[#1C121B]/92 via-[#1C121B]/58 to-transparent md:hidden"
        />

        <div className="mx-auto w-full max-w-[1440px]">
          <div className="max-w-[520px]">
            <div className="flex items-center gap-3.5">
              <span aria-hidden="true" className="h-px w-8 bg-[#F0A875]" />
              <p className="text-[14px] font-normal tracking-[0.14em] text-[#EBDDD0]/86 uppercase">
                About Sora Urban Developments
              </p>
            </div>
            <h1 className="font-display mt-5 text-[clamp(2.45rem,4.4vw,4rem)] leading-[1.03] font-extralight text-[#EBDDD0]">
              Discipline in plane,
              <br />
              light, and structure.
            </h1>
            <p className="mt-5 text-[16px] leading-[1.6] font-normal text-[#EBDDD0]/84 md:text-[19px]">
              An architectural real estate practice focused on calm, enduring residential
              buildings shaped with structural engineers, daylight specialists, and local
              craftspeople.
            </p>

            <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-[#EBDDD0]/22 pt-5 text-[14px] text-[#EBDDD0] tabular-nums">
              <div>
                <dt className="text-[#EBDDD0]/70">Height</dt>
                <dd className="mt-1 text-[24px] leading-none font-light text-[#EBDDD0] md:text-[28px]">
                  54 m
                </dd>
              </div>
              <div>
                <dt className="text-[#EBDDD0]/70">Levels</dt>
                <dd className="mt-1 text-[24px] leading-none font-light text-[#EBDDD0] md:text-[28px]">
                  14
                </dd>
              </div>
              <div>
                <dt className="text-[#EBDDD0]/70">Delivery</dt>
                <dd className="mt-1 text-[24px] leading-none font-light text-[#EBDDD0] md:text-[28px]">
                  2027
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* SECTION 2 — Alternating Cream Band (#EBDDD0) */}
      <section className="safe-px relative bg-[#EBDDD0] py-20 text-[#1C121B] md:py-28">
        <div className="mx-auto max-w-[1440px]">
          <div className="flex items-center gap-3.5">
            <span aria-hidden="true" className="h-px w-8 bg-[#32212F]" />
            <p className="text-[14px] font-normal tracking-[0.14em] text-[#32212F] uppercase">
              Design Principles
            </p>
          </div>
          <h2 className="font-display mt-4 max-w-2xl text-[clamp(2.2rem,3.8vw,3.5rem)] leading-[1.05] font-extralight text-[#1C121B]">
            Built to feel quiet decades after handover.
          </h2>

          <div className="mt-12 grid gap-10 border-t border-[#1C121B]/20 pt-10 md:grid-cols-3 md:gap-12">
            {PRINCIPLES.map((item) => (
              <div key={item.index}>
                <div className="text-[14px] font-normal tracking-[0.14em] text-[#5A4252] uppercase tabular-nums">
                  {item.index}
                </div>
                <h3 className="font-display mt-2 text-[28px] leading-tight font-light text-[#1C121B]">
                  {item.title}
                </h3>
                <p className="mt-3 text-[16px] leading-[1.6] font-normal text-[#32212F]">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 3 — Alternating Dark Closing CTA (#1C121B) */}
      <section className="safe-px relative bg-[#1C121B] py-20 text-[#EBDDD0] md:py-24">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-8 md:flex-row md:items-end">
          <div className="max-w-xl">
            <div className="flex items-center gap-3.5">
              <span aria-hidden="true" className="h-px w-8 bg-[#F0A875]" />
              <p className="text-[14px] font-normal tracking-[0.14em] text-[#EBDDD0]/82 uppercase">
                Next Step
              </p>
            </div>
            <h2 className="font-display mt-4 text-[clamp(2.1rem,3.6vw,3.2rem)] leading-[1.05] font-extralight text-[#EBDDD0]">
              Explore the flagship tower in real time.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3.5">
            <Link
              href="/projects/sora-one"
              className="inline-flex min-h-[48px] items-center justify-center bg-[#EBDDD0] px-7 text-[14px] font-medium tracking-[0.14em] text-[#1C121B] uppercase transition-colors hover:bg-[#F0A875] hover:text-[#1C121B]"
            >
              Explore Sora One
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-[48px] items-center justify-center border border-[#EBDDD0]/42 px-7 text-[14px] font-normal tracking-[0.14em] text-[#EBDDD0] uppercase transition-colors hover:border-[#F0A875] hover:text-[#F0A875]"
            >
              Private inquiry
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
