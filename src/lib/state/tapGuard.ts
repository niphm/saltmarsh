/**
 * Ignores the same tap repeated within `ms`, so a quick double tap on Cast or Use doesn't cast or use twice.
 * Returns a check: true to go ahead, false for a repeat. A different tap always goes ahead.
 */
export function tapGuard(ms = 800, now: () => number = () => Date.now()): (key: string) => boolean {
  let last = '';
  let at = -Infinity;
  return (key) => {
    const t = now();
    if (key === last && t - at < ms) return false;
    last = key;
    at = t;
    return true;
  };
}
