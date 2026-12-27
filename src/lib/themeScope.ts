import type { RouteMode } from "@/store/useSceneStore";

/**
 * The Plum / Cream / Apricot Golden Hour art direction now applies site-wide.
 * Kept as a clean helper so individual scenes can still branch sky/street mood cleanly.
 */
export function isSoraGoldenMode(
  _routeMode: RouteMode,
  _activeProjectSlug: string
): boolean {
  void _routeMode;
  void _activeProjectSlug;
  return true;
}
