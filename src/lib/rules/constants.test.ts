import { describe, expect, it } from 'vitest';
import { profForLevel } from './constants';

describe('profForLevel', () => {
  it.each([
    [1, 2],
    [4, 2],
    [5, 3],
    [9, 4],
    [13, 5],
    [16, 5],
    [17, 6],
    [20, 6],
    [0, 2],
    [30, 6],
  ])('level %s -> +%s', (level, prof) => {
    expect(profForLevel(level)).toBe(prof);
  });
});
