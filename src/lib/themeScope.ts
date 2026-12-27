import type { RouteMode } from "@/store/useSceneStore";

/**
 * Isolates the new Golden Hour art direction (plum #32212F / cream #EBDDD0 / apricot #F0A875)
 * strictly to Sora One (Home "/" and "/projects/sora-one") until approved for other routes.
 */
export function isSoraGoldenMode(
  routeMode: RouteMode,
  activeProjectSlug: string
): boolean {
  return (
    routeMode === "home" ||
    (routeMode === "project-detail" && activeProjectSlug === "sora-one")
  );
}
