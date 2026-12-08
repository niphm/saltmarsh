import { describe, expect, it } from 'vitest';
import { normalize } from './character';
import { oldTrackerFor } from '../rules/oldapp';

/*
 * Players' characters live in characters/ (gitignored: the repo is public), one JSON file each, ready
 * to load into their accounts (supabase/README.md). Each must already be in the app's exact format,
 * so loading it changes nothing when the app reads it. On a machine without the folder (CI) there's
 * nothing to check.
 */
const files = import.meta.glob<unknown>('/characters/*.json', { eager: true, import: 'default' });

describe("players' characters", () => {
  it("are in the app's character format", () => {
    for (const [path, doc] of Object.entries(files)) {
      const c = normalize(doc);
      expect(c, path).toEqual(doc);
      expect(c.example, path).toBe(false);
      expect(c.id, path).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    }
  });

  it("match the old tracker's map of pips to resources", () => {
    for (const [path, doc] of Object.entries(files)) {
      const c = normalize(doc);
      const m = oldTrackerFor(c);
      expect(m, path).toBeDefined();
      for (const r of m?.resources ?? []) expect(c.resources.map((x) => x.id), `${path} ${r.from}`).toContain(r.to);
      expect(m?.slots.length ?? 0, path).toBeLessThanOrEqual(c.slots.filter((n) => n > 0).length);
    }
  });

  it('have different ids', () => {
    const ids = Object.values(files).map((d) => normalize(d).id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
