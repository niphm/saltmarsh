import { describe, expect, it } from 'vitest';
import TOUR from '../data/tour.json';
import { tourJumps, tourTime } from './tour';

describe('the tour', () => {
  it('shows times as minutes and seconds', () => {
    expect(tourTime(0)).toBe('0:00');
    expect(tourTime(9.8)).toBe('0:09');
    expect(tourTime(65.4)).toBe('1:05');
  });

  it('lists every chapter and scene to jump to, in order, without the title card', () => {
    const jumps = tourJumps(TOUR);
    expect(jumps[0]?.id).toBe('welcome');
    expect(jumps[0]?.chapter).toBe(true);
    expect(jumps.find((j) => j.id === 'cloud')?.isNew).toBe(true);
    expect(jumps.map((j) => j.at)).toEqual([...jumps.map((j) => j.at)].sort((a, b) => a - b));
  });

  it('has a unique id, a headline and a kind for every scene', () => {
    expect(new Set(TOUR.map((s) => s.id)).size).toBe(TOUR.length);
    for (const s of TOUR) {
      expect(s.title.length).toBeGreaterThan(0);
      expect(['card', 'chapter', 'scene']).toContain(s.kind);
    }
  });
});
