"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Project } from "@/data/types";
import { useSceneStore } from "@/store/useSceneStore";

interface ProjectsViewProps {
  projects: Project[];
}

/**
 * Editorial portfolio directory synced to the persistent 3D Canvas.
 * On mobile (and desktop), tapping a project selects it to update the live 3D preview;
 * an explicit "View project" button opens /projects/[slug].
 */
export function ProjectsView({ projects }: ProjectsViewProps) {
  const [selectedSlug, setSelectedSlug] = useState(projects[0]?.slug ?? "");
  const setRouteMode = useSceneStore((s) => s.setRouteMode);
  const setActiveProjectSlug = useSceneStore((s) => s.setActiveProjectSlug);

  useEffect(() => {
    setRouteMode("projects");
    if (selectedSlug) {
      setActiveProjectSlug(selectedSlug);
    }
  }, [setRouteMode, setActiveProjectSlug, selectedSlug]);

  const activeProject =
    projects.find((p) => p.slug === selectedSlug) ?? projects[0];

  const handleSelect = (slug: string) => {
    setSelectedSlug(slug);
    setActiveProjectSlug(slug);
  };

  return (
    <main className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-end pt-16 md:justify-center md:pt-20">
      <div className="safe-px safe-pb mx-auto w-full max-w-[1440px] md:pb-0">
        <div className="pointer-events-auto max-w-lg border border-ink bg-paper/95 p-4 backdrop-blur-sm md:p-8">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[14px] font-medium tracking-[0.12em] text-ink uppercase tabular-nums">
              Portfolio · {String(projects.length).padStart(2, "0")}{" "}
              {projects.length === 1 ? "Residence" : "Residences"}
            </p>
          </div>
          <h1 className="font-display mt-1 text-[34px] leading-[0.95] text-ink md:mt-2 md:text-[clamp(2.75rem,5.5vw,4.5rem)]">
            Selected developments.
          </h1>
          <p className="mt-2 hidden text-[14px] leading-relaxed text-ink-strong md:block md:mt-3">
            Select a development to inspect its architectural form, then open the full
            building explorer.
          </p>

          <ul
            aria-label="Developments list"
            className="mt-3 divide-y divide-hairline-strong border-y border-ink md:mt-5"
          >
            {projects.map((project) => {
              const selected = project.slug === activeProject?.slug;
              return (
                <li key={project.slug}>
                  <button
                    type="button"
                    onClick={() => handleSelect(project.slug)}
                    onPointerEnter={() => handleSelect(project.slug)}
                    aria-pressed={selected}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors md:gap-4 md:py-4 ${
                      selected
                        ? "bg-ink text-white"
                        : "bg-transparent text-ink hover:bg-white"
                    }`}
                  >
                    <div>
                      <div className="text-[14px] font-medium tabular-nums">
                        {project.code} · {project.location}
                      </div>
                      <div className="font-display text-[28px] leading-none md:text-[32px]">
                        {project.name}
                      </div>
                    </div>
                    <div className="shrink-0 text-right text-[14px] font-medium tabular-nums">
                      <div>{project.floors.length} Floors</div>
                      <div>{project.status}</div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {activeProject && (
            <div className="mt-3 flex flex-col gap-3 md:mt-5 md:gap-4">
              <div className="grid grid-cols-3 gap-2 text-[14px] text-ink tabular-nums md:gap-3">
                <div>
                  <div className="text-ink-strong">Height</div>
                  <div className="font-semibold">{activeProject.heightMeters} m</div>
                </div>
                <div>
                  <div className="text-ink-strong">Area</div>
                  <div className="font-semibold">{activeProject.totalAreaSqm}</div>
                </div>
                <div>
                  <div className="text-ink-strong">Year</div>
                  <div className="font-semibold">{activeProject.year}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={`/projects/${activeProject.slug}`}
                  className="inline-flex min-h-[44px] w-full items-center justify-center border border-ink bg-ink px-6 text-[14px] font-medium text-white transition-colors hover:bg-white hover:text-ink md:w-auto"
                >
                  View project
                </Link>
                {projects.length > 1 && (
                  <span className="text-[14px] font-medium text-ink">
                    Tap a row to preview
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
