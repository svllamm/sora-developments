"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Project } from "@/data/types";
import { useSceneStore } from "@/store/useSceneStore";

interface ProjectsViewProps {
  projects: Project[];
}

/**
 * Editorial portfolio directory synced to the persistent dusk 3D Canvas.
 * Borderless left column on desktop backed by a soft plum gradient;
 * compact translucent dusk strip on mobile so the full building shines cleanly above.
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
    <main className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-end overflow-hidden pt-20 text-[#EBDDD0] md:justify-center">
      {/* Soft feathered plum gradient scrims (zero opaque box frames) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 -z-10 hidden w-[56%] bg-gradient-to-r from-[#1C121B]/92 via-[#1C121B]/66 to-transparent md:block"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[52%] bg-gradient-to-t from-[#1C121B]/96 via-[#1C121B]/82 to-transparent md:hidden"
      />

      <div className="safe-px safe-pb mx-auto w-full max-w-[1440px] md:pb-0">
        <div className="pointer-events-auto max-w-[520px]">
          <div className="flex items-center gap-3.5">
            <span aria-hidden="true" className="h-px w-8 bg-[#F0A875]" />
            <p className="text-[14px] font-normal tracking-[0.14em] text-[#EBDDD0]/86 uppercase tabular-nums">
              Portfolio · {String(projects.length).padStart(2, "0")}{" "}
              {projects.length === 1 ? "Residence" : "Residences"}
            </p>
          </div>
          <h1 className="font-display mt-2 text-[32px] leading-[1.03] font-extralight text-[#EBDDD0] md:mt-4 md:text-[clamp(3.25rem,4.3vw,3.9rem)]">
            Selected developments.
          </h1>
          <p className="mt-3 hidden text-[18px] leading-[1.55] font-normal text-[#EBDDD0]/80 md:block">
            Select a residence to inspect its form at twilight, then open the interactive
            floor explorer.
          </p>

          <ul
            aria-label="Developments list"
            className="mt-3 divide-y divide-[#EBDDD0]/18 border-y border-[#EBDDD0]/22 md:mt-6"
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
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors md:gap-4 md:py-4 ${
                      selected
                        ? "bg-[#EBDDD0] text-[#1C121B]"
                        : "bg-transparent text-[#EBDDD0] hover:bg-[#EBDDD0]/10"
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`truncate text-[14px] font-normal tabular-nums ${
                          selected ? "text-[#1C121B]/78" : "text-[#EBDDD0]/72"
                        }`}
                      >
                        {project.code} · {project.location}
                      </div>
                      <div className="font-display mt-0.5 text-[24px] leading-none font-light md:text-[30px]">
                        {project.name}
                      </div>
                    </div>
                    <div className="shrink-0 text-right text-[14px] font-normal tabular-nums">
                      <div>{project.floors.length} Floors</div>
                      <div
                        className={`hidden md:block ${
                          selected ? "text-[#1C121B]/75" : "text-[#EBDDD0]/70"
                        }`}
                      >
                        {project.status}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {activeProject && (
            <div className="mt-3 flex flex-col gap-3 md:mt-6 md:gap-5">
              <div className="grid grid-cols-3 gap-2 text-[14px] text-[#EBDDD0] tabular-nums md:gap-4">
                <div>
                  <div className="text-[#EBDDD0]/70">Height</div>
                  <div className="mt-0.5 text-[16px] font-normal">{activeProject.heightMeters} m</div>
                </div>
                <div>
                  <div className="text-[#EBDDD0]/70">Area</div>
                  <div className="mt-0.5 text-[16px] font-normal">{activeProject.totalAreaSqm}</div>
                </div>
                <div>
                  <div className="text-[#EBDDD0]/70">Year</div>
                  <div className="mt-0.5 text-[16px] font-normal">{activeProject.year}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <Link
                  href={`/projects/${activeProject.slug}`}
                  className="inline-flex min-h-[46px] w-full items-center justify-center bg-[#EBDDD0] px-7 text-[14px] font-medium tracking-[0.14em] text-[#1C121B] uppercase transition-colors hover:bg-[#F0A875] hover:text-[#1C121B] md:w-auto"
                >
                  View project
                </Link>
                {projects.length > 1 && (
                  <span className="hidden text-[14px] font-normal text-[#EBDDD0]/76 md:inline">
                    Select a row to preview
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
