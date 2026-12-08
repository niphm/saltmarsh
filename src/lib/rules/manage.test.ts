import { describe, expect, it } from 'vitest';
import { PC } from '../model/types';
import { pickle, tidewick } from './fixtures';
import {
  bodyChoices,
  deleteCharacterWarning,
  newCharacter,
  portraitCrop,
  setBodySex,
  setBodySize,
  setPortrait,
  setSkin,
  swapPortrait,
  skinChoices,
  toggleSave,
  toggleSkill,
  withoutCharacter,
} from './manage';

describe('themes', () => {
  it('lists the eight themes with the current one on', () => {
    const c = tidewick();
    expect(skinChoices(c).map((s) => [s.name, s.on])).toEqual([
      ['Harbor', true],
      ['Midnight', false],
      ['Hearth', false],
      ['Storm', false],
      ['Forge', false],
      ['Corsair', false],
      ['Lighthouse', false],
      ['Sailcloth', false],
    ]);
    expect(setSkin(c, 'sailcloth')).toEqual({ ok: true, message: 'Sailcloth theme.' });
    expect(c.skin).toBe('sailcloth');
  });

  it('refuses a theme that does not exist', () => {
    // @ts-expect-error not a theme
    expect(setSkin(tidewick(), 'neon').ok).toBe(false);
  });
});

describe('proficiency toggles', () => {
  it('toggles a saving throw, keeping them in ability order', () => {
    const c = tidewick(); // con, cha
    expect(toggleSave(c, 'str')).toEqual({ ok: true, message: 'Proficient in Strength saving throws.' });
    expect(c.saves).toEqual(['str', 'con', 'cha']);
    expect(toggleSave(c, 'con')).toEqual({ ok: true, message: 'No longer proficient in Constitution saving throws.' });
    expect(c.saves).toEqual(['str', 'cha']);
  });

  it('steps a skill through proficient, Expertise and back to none', () => {
    const c = tidewick();
    expect(toggleSkill(c, 'Stealth')).toEqual({ ok: true, message: 'Proficient in Stealth.' });
    expect(c.skills).toContain('Stealth');
    expect(toggleSkill(c, 'Stealth')).toEqual({ ok: true, message: 'Expertise in Stealth.' });
    expect(c.expertise).toEqual(['Stealth']);
    expect(toggleSkill(c, 'Stealth')).toEqual({ ok: true, message: 'No longer proficient in Stealth.' });
    expect(c.skills).not.toContain('Stealth');
    expect(c.expertise).toEqual([]);
    expect(toggleSkill(c, 'Juggling').ok).toBe(false);
  });

  it('keeps skills in the sheet order', () => {
    const c = tidewick();
    c.skills = ['Arcana', 'Investigation'];
    toggleSkill(c, 'Athletics');
    expect(c.skills).toEqual(['Arcana', 'Athletics', 'Investigation']);
  });
});

describe('body figure', () => {
  it('shows the current body and size, and changes them', () => {
    const c = tidewick(); // male, Small
    const v = bodyChoices(c);
    expect(v.sex.filter((x) => x.on).map((x) => x.label)).toEqual(['Male']);
    expect(v.size.filter((x) => x.on).map((x) => x.label)).toEqual(['Small']);
    expect(setBodySex(c, 'f')).toEqual({ ok: true, message: 'Body: female.' });
    expect(setBodySize(c, 'l')).toEqual({ ok: true, message: 'Size: Large.' });
    expect([c.bodySex, c.bodySize]).toEqual(['f', 'l']);
  });
});

describe('portraits', () => {
  it('crops a wide picture to 3:4 from the middle', () => {
    expect(portraitCrop(1200, 800, 420, 560)).toEqual({ sx: 300, sy: 0, sw: 600, sh: 800 });
  });

  it('crops a tall picture towards the top', () => {
    const r = portraitCrop(600, 1800, 420, 560);
    expect(r.sw).toBe(600);
    expect(r.sh).toBe(800);
    expect(r.sx).toBe(0);
    expect(r.sy).toBe(200); // a fifth of the 1000 spare pixels
  });

  it('sets the picture for the character or a companion', () => {
    const c = tidewick();
    expect(setPortrait(c, PC, 'data:image/jpeg;base64,AAAA')).toEqual({ ok: true, message: 'Picture updated.' });
    expect(c.portrait).toBe('data:image/jpeg;base64,AAAA');
    setPortrait(c, pickle(c).id, 'data:image/jpeg;base64,BBBB');
    expect(pickle(c).portrait).toBe('data:image/jpeg;base64,BBBB');
    expect(setPortrait(c, PC, 'javascript:alert(1)').ok).toBe(false);
    expect(setPortrait(c, 'gone', 'data:image/png;base64,AAAA').ok).toBe(false);
  });
});

describe('uploaded pictures', () => {
  it('swaps a data URL for its Storage path wherever it is used', () => {
    const c = tidewick();
    c.portrait = 'data:image/jpeg;base64,AAAA';
    pickle(c).portrait = 'data:image/jpeg;base64,AAAA';
    expect(swapPortrait(c, 'data:image/jpeg;base64,AAAA', 'u/c/pc-1.jpg')).toEqual({ ok: true });
    expect([c.portrait, pickle(c).portrait]).toEqual(['u/c/pc-1.jpg', 'u/c/pc-1.jpg']);
    expect(swapPortrait(c, 'data:image/jpeg;base64,AAAA', 'x').ok).toBe(false);
  });
});

describe('new and deleted characters', () => {
  it('makes a blank character in the current theme', () => {
    const c = tidewick();
    c.skin = 'storm';
    const n = newCharacter(c);
    expect(n).toMatchObject({ name: 'New character', skin: 'storm', example: false });
    expect(n.id).not.toBe(c.id);
  });

  it('warns before deleting', () => {
    expect(deleteCharacterWarning(tidewick())).toEqual({
      title: 'Delete Tidewick Greyholt?',
      message: 'This removes the character and its companions from your account, on every device. It cannot be undone.',
      confirmLabel: 'Delete for good',
    });
  });

  it('removes a character, and leaves a blank one when the last goes', () => {
    const a = tidewick();
    const b = newCharacter(a);
    expect(withoutCharacter([a, b], a.id)).toEqual([b]);
    const left = withoutCharacter([b], b.id);
    expect(left).toHaveLength(1);
    expect(left[0]?.id).not.toBe(b.id);
    expect(left[0]?.name).toBe('New character');
  });
});
