/**
 * Centralized hint/tooltip visibility policy for the built-in Coordinate Grid module.
 * Set GRID_TOOLTIPS_DEFAULT_ENABLED to false (or toggle in gridStore) to disable
 * all helper hints across grid controls in a single place.
 */
export const GRID_TOOLTIPS_DEFAULT_ENABLED = true;

export function resolveGridHint(
  tooltipsEnabled: boolean,
  text: string
): string | undefined {
  if (!tooltipsEnabled) return undefined;
  return text;
}
