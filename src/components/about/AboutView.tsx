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
    <main className="safe-px relative mx-auto min-h-dvh w-full max-w-[1440px] pt-28 pb-20 md:pt-36">
      <div className="max-w-2xl border border-ink bg-paper/90 p-6 backdrop-blur-sm md:p-10">
        <p className="text-[14px] font-medium tracking-[0.14em] text-ink uppercase">
          About Sora Urban Developments
        </p>
        <h1 className="font-display mt-3 text-[clamp(2.2rem,4.4vw,3.85rem)] leading-[1.0] text-ink">
          Discipline in plane,
          <br />
          light, and structure.
        </h1>
        <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-ink-strong">
          Sora Urban Developments is an architectural real estate practice focused on calm,
          enduring residential buildings. We collaborate with structural engineers, daylight
          specialists, and local craftspeople to deliver spaces stripped of visual noise.
        </p>

        <dl className="mt-8 grid grid-cols-3 gap-4 border-y border-ink py-5 text-[14px] text-ink tabular-nums">
          <div>
            <dt className="text-ink-strong">Flagship height</dt>
            <dd className="mt-1 text-[28px] leading-none font-semibold text-ink tabular-nums">54 m</dd>
          </div>
          <div>
            <dt className="text-ink-strong">Levels</dt>
            <dd className="mt-1 text-[28px] leading-none font-semibold text-ink tabular-nums">14</dd>
          </div>
          <div>
            <dt className="text-ink-strong">Target delivery</dt>
            <dd className="mt-1 text-[28px] leading-none font-semibold text-ink tabular-nums">2027</dd>
          </div>
        </dl>

        <div className="mt-8 divide-y divide-hairline-strong">
          {PRINCIPLES.map((item) => (
            <div key={item.index} className="py-5 first:pt-0 last:pb-0">
              <div className="text-[14px] font-semibold text-ink tabular-nums">
                {item.index} — {item.title}
              </div>
              <p className="mt-1.5 text-[14px] leading-relaxed text-ink-strong">
                {item.body}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-hairline pt-6">
          <Link
            href="/projects/sora-one"
            className="sora-cta-apricot inline-flex min-h-[44px] items-center justify-center px-6 text-[14px] font-semibold transition-colors"
          >
            Explore Sora One
          </Link>
          <Link
            href="/contact"
            className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-paper px-6 text-[14px] font-medium text-ink transition-colors hover:bg-ink hover:text-paper"
          >
            Private inquiry
          </Link>
        </div>
      </div>
    </main>
  );
}
