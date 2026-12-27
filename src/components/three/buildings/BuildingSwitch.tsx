"use client";

import { getProjectBySlug, getDefaultProject } from "@/data";
import { useSceneStore } from "@/store/useSceneStore";
import { TowerGreybox } from "./TowerGreybox";
import { CantileverModel } from "./CantileverModel";

/**
 * Selects the active architectural building model inside the single persistent <Canvas>.
 * Home, About, and Contact always showcase Sora One (Tower);
 * Projects and Project Details dynamically switch based on activeProjectSlug.
 */
export function BuildingSwitch() {
  const routeMode = useSceneStore((s) => s.routeMode);
  const activeProjectSlug = useSceneStore((s) => s.activeProjectSlug);

  const project =
    routeMode === "projects" || routeMode === "project-detail"
      ? getProjectBySlug(activeProjectSlug) ?? getDefaultProject()
      : getDefaultProject();

  if (project.archetype === "cantilever") {
    return <CantileverModel />;
  }

  return <TowerGreybox />;
}
