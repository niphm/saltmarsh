import { describe, expect, it } from 'vitest';
import { tapGuard } from './tapGuard';

describe('tapGuard', () => {
  it('lets the first tap through and ignores the same tap again within the window', () => {
    let t = 1000;
    const go = tapGuard(800, () => t);
    expect(go('cast:bless')).toBe(true);
    t += 150;
    expect(go('cast:bless')).toBe(false);
    t += 500;
    expect(go('cast:bless')).toBe(false);
    t += 200;
    expect(go('cast:bless')).toBe(true);
  });

  it('never holds up a different tap', () => {
    let t = 0;
    const go = tapGuard(800, () => t);
    expect(go('cast:bless')).toBe(true);
    t += 50;
    expect(go('item:potion')).toBe(true);
    t += 50;
    expect(go('cast:bless')).toBe(true);
  });
});
