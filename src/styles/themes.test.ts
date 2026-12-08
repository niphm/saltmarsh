import { describe, expect, it } from 'vitest';
import { SKINS } from '../lib/rules/manage';

/*
 * Every theme in the swatch list has a file in themes/ that sets all the colour tokens, and its text
 * colours meet WCAG AA contrast (4.5:1) on the backgrounds they're used on. The HP bar fills need 3:1.
 */
const files = import.meta.glob<string>('./themes/*.css', { query: '?raw', import: 'default', eager: true });
const indexHtml = Object.values(import.meta.glob<string>('/index.html', { query: '?raw', import: 'default', eager: true }))[0] ?? '';
const themeCss = (id: string): string => files[`./themes/${id}.css`] ?? '';

const TOKENS = ['bg', 'panel', 'panel2', 'line', 'ink', 'mute', 'accent', 'accent-ink', 'pet', 'pet-ink', 'good', 'warn', 'bad'];

/** [text or fill, background, minimum ratio] */
const PAIRS: [string, string, number][] = [
  ['ink', 'bg', 4.5],
  ['ink', 'panel', 4.5],
  ['ink', 'panel2', 4.5],
  ['mute', 'bg', 4.5],
  ['mute', 'panel', 4.5],
  ['mute', 'panel2', 4.5],
  ['accent', 'bg', 4.5],
  ['accent', 'panel', 4.5],
  ['accent-ink', 'accent', 4.5],
  ['pet', 'panel', 4.5],
  ['pet-ink', 'pet', 4.5],
  ['bad', 'bg', 4.5],
  ['bad', 'panel', 4.5],
  ['warn', 'panel', 4.5],
  ['good', 'panel2', 3],
  ['warn', 'panel2', 3],
  ['bad', 'panel2', 3],
];

const channel = (hex: string, i: number): number => {
  const v = parseInt(hex.slice(i, i + 2), 16) / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string): number => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const tokens = (css: string): Record<string, string> =>
  Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2]]));

describe('themes', () => {
  it('has one file per theme, and no others', () => {
    const ids = Object.keys(files).map((p) => p.replace(/^.*\/(.+)\.css$/, '$1'));
    expect(ids.sort()).toEqual(SKINS.map((s) => s.id).sort());
  });

  it('sets every colour token in each theme, for the page and its swatch', () => {
    for (const { id } of SKINS) {
      const css = themeCss(id);
      expect(css, id).toContain(`body[data-skin='${id}']`);
      expect(css, id).toContain(`.swatch[data-skin='${id}']`);
      expect(Object.keys(tokens(css)).sort(), id).toEqual([...TOKENS].sort());
    }
  });

  it('meets WCAG AA contrast in every theme', () => {
    const fails: string[] = [];
    for (const { id } of SKINS) {
      const t = tokens(themeCss(id));
      for (const [fg, bg, min] of PAIRS) {
        const r = contrast(t[fg] ?? '', t[bg] ?? '');
        if (r < min) fails.push(`${id}: ${fg} on ${bg} is ${r.toFixed(2)}:1, needs ${min}:1`);
      }
    }
    expect(fails).toEqual([]);
  });

  it('uses one green, amber and red for health in every dark theme', () => {
    const dark = SKINS.map((s) => themeCss(s.id)).filter((css) => css.includes('color-scheme: dark'));
    expect(dark.length).toBeGreaterThan(1);
    const sets = new Set(dark.map((css) => ['good', 'warn', 'bad'].map((k) => tokens(css)[k]).join(' ')));
    expect([...sets]).toEqual(['#6fcf97 #e8b84a #ec7a70']);
  });

  it('lists the same themes in the first paint (index.html)', () => {
    const list = indexHtml.match(/var skins = \[([^\]]*)\]/)?.[1] ?? '';
    expect([...list.matchAll(/'(\w+)'/g)].map((m) => m[1])).toEqual(SKINS.map((s) => s.id));
  });
});
