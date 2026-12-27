import { towerProject } from "./projects/tower";
import { cantileverProject } from "./projects/cantilever";
import type { Project } from "./types";

/**
 * Project registry.
 * Adding a new project file under ./projects/ and listing it here automatically
 * adds it to /projects, /projects/[slug], and the persistent 3D Canvas switcher.
 */
export const PROJECTS: Project[] = [towerProject, cantileverProject];

export function getProjectBySlug(slug: string): Project | undefined {
  return PROJECTS.find((p) => p.slug === slug);
}

export function getDefaultProject(): Project {
  return PROJECTS[0];
}
