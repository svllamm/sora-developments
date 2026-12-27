import { towerProject } from "./projects/tower";
import type { Project } from "./types";

/**
 * Project registry.
 * Phase 1A/1B builds Sora One (Tower) first as the template.
 * Cantilever and Courtyard will be added here after Tower approval.
 */
export const PROJECTS: Project[] = [towerProject];

export function getProjectBySlug(slug: string): Project | undefined {
  return PROJECTS.find((p) => p.slug === slug);
}

export function getDefaultProject(): Project {
  return PROJECTS[0];
}
