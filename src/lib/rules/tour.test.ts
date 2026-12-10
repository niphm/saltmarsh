import { describe, expect, it } from 'vitest';
import VIDEOS from '../data/videos.json';
import { firstVideo, tourTime, videoList, type TourVideo } from './tour';

const sample: TourVideo[] = [
  {
    id: 'a',
    title: 'First',
    blurb: 'One.',
    length: 47.6,
    scenes: [
      { id: 'title', kind: 'card', title: 'First', text: '', at: 0 },
      { id: 'x', kind: 'scene', title: 'X', text: 'Ex.', new: true, at: 2 },
      { id: 'y', kind: 'scene', title: 'Y', text: 'Why.', at: 9 },
    ],
  },
  { id: 'b', title: 'Second', blurb: 'Two.', length: 65, scenes: [] },
];

describe('the how-to videos', () => {
  it('shows times as minutes and seconds', () => {
    expect(tourTime(0)).toBe('0:00');
    expect(tourTime(9.4)).toBe('0:09');
    expect(tourTime(47.6)).toBe('0:48');
    expect(tourTime(65.4)).toBe('1:05');
  });

  it('lists the videos in order, with lengths, captions (no cards) and the next one', () => {
    const list = videoList(sample);
    expect(list.map((v) => v.id)).toEqual(['a', 'b']);
    expect(list[0]?.length).toBe('0:48');
    expect(list[0]?.captions).toEqual([
      { id: 'x', title: 'X', text: 'Ex.', isNew: true },
      { id: 'y', title: 'Y', text: 'Why.', isNew: false },
    ]);
    expect(list[0]?.next).toEqual({ id: 'b', title: 'Second' });
    expect(list[1]?.next).toBeNull();
    expect(firstVideo(sample)?.id).toBe('a');
    expect(firstVideo([])).toBeNull();
  });

  it('starts with the highlights, and every video and scene is well formed', () => {
    expect(VIDEOS[0]?.id).toBe('highlights');
    expect(new Set(VIDEOS.map((v) => v.id)).size).toBe(VIDEOS.length);
    for (const v of VIDEOS) {
      expect(v.title.length).toBeGreaterThan(0);
      expect(v.blurb.length).toBeGreaterThan(0);
      expect(new Set(v.scenes.map((s) => s.id)).size).toBe(v.scenes.length);
      for (const s of v.scenes) {
        expect(s.title.length).toBeGreaterThan(0);
        expect(['card', 'scene']).toContain(s.kind);
      }
      const at = v.scenes.map((s) => s.at);
      expect(at).toEqual([...at].sort((a, b) => a - b));
    }
  });
});
