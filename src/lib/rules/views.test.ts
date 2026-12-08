import { describe, expect, it } from 'vitest';
import { signed } from './constants';
import { spell, tidewick } from './fixtures';
import { abilityGroups, headerView, spellbookView, trackerChoiceAt, trackerMode, trackerToggle } from './views';

describe('character header', () => {
  it('builds the subtitle and the stats in two groups, with spell DC and attack from the casting ability', () => {
    const v = headerView(tidewick());
    expect(v.subtitle).toBe('Human · Divine Soul Sorcerer · level 4 · Sailor');
    expect(v.groups.map((g) => [g.label, g.stats.map((s) => `${s.label} ${s.value}`)])).toEqual([
      ['Combat', ['Armor 13', 'Initiative +2', 'Speed 30']],
      ['Proficiency and spellcasting', ['Prof. +2', 'Spell DC 14', 'Spell atk +6']],
    ]);
  });

  it('adds the initiative bonus, skips blank parts, and without a casting ability puts proficiency with the combat stats', () => {
    const c = tidewick();
    c.initBonus = -3;
    c.background = '';
    c.spellAbility = '';
    const v = headerView(c);
    expect(v.subtitle).toBe('Human · Divine Soul Sorcerer · level 4');
    expect(v.groups.map((g) => g.label)).toEqual(['Combat and proficiency']);
    expect(v.groups[0]?.stats.find((s) => s.label === 'Initiative')?.value).toBe('−1');
    expect(v.groups[0]?.stats.map((s) => s.label)).toEqual(['Armor', 'Initiative', 'Speed', 'Prof.']);
  });

  it('signs numbers with a typographic minus', () => {
    expect(signed(0)).toBe('+0');
    expect(signed(3)).toBe('+3');
    expect(signed(-2)).toBe('−2');
  });
});

describe('Actions tab', () => {
  it('groups abilities by cost and puts the universal actions under Actions', () => {
    const groups = abilityGroups(tidewick());
    expect(groups.map((g) => g.title)).toEqual(['Actions', 'Bonus actions', 'Reactions', 'No action needed']);
    const [actions, bonus, , free] = groups;
    expect(actions?.rows.map((r) => r.name)).toEqual(['Dagger', 'Light crossbow']);
    expect(actions?.universal.map((u) => u.name)).toContain('Dash');
    expect(bonus?.universal).toEqual([]);
    expect(groups[2]?.empty).toBe('No reactions of your own yet.');
    expect(bonus?.rows[0]?.name).toBe('Create spell slot');
    expect(free?.rows.map((r) => `${r.name}: ${r.resource}`)).toEqual([
      'Quickened Spell: Sorcery points 3/4',
      'Favored by the Gods: Favored by the Gods 1/1',
    ]);
  });

  it('always shows Actions and Reactions, even with no abilities', () => {
    const c = tidewick();
    c.actions = [];
    const groups = abilityGroups(c);
    expect(groups.map((g) => [g.title, g.rows.length, g.universal.map((u) => u.name)[0]])).toEqual([
      ['Actions', 0, 'Dash'],
      ['Reactions', 0, 'Opportunity attack'],
    ]);
  });
});

describe('Spellbook tab', () => {
  it('groups spells by level with slots left, and the DC heading', () => {
    const v = spellbookView(tidewick());
    expect(v.heading).toBe('Spell save DC 14 · attack +6');
    expect(v.groups.map((g) => g.title)).toEqual(['Cantrips', '1st level · 3 of 4 slots left', '2nd level · 3 of 3 slots left']);
    const bless = v.groups[1]?.rows.find((r) => r.name === 'Bless');
    expect(bless).toMatchObject({ costLabel: 'Action', conc: true, ritual: false, meta: '30 ft · 1 minute', prepared: true });
  });

  it('marks unprepared spells and falls back to "Spells" without a casting ability', () => {
    const c = tidewick();
    spell(c, 'Magic Missile').prepared = false;
    c.spellAbility = '';
    const v = spellbookView(c);
    expect(v.heading).toBe('Spells');
    expect(v.groups[1]?.rows.find((r) => r.name === 'Magic Missile')?.prepared).toBe(false);
  });

  it('has no groups for an empty spellbook', () => {
    const c = tidewick();
    c.spells = [];
    expect(spellbookView(c).groups).toEqual([]);
  });
});

describe('combat tracker size', () => {
  const full = { compact: false, sticky: true, pinned: false };

  it('is full at the top of the page and pins a compact bar once scrolled past, leaving the page still', () => {
    expect(trackerMode(false, null, false)).toEqual(full);
    expect(trackerMode(true, null, false)).toEqual({ compact: false, sticky: false, pinned: true });
  });

  it('follows the player: opened stays full, closed stays compact, wherever the page is', () => {
    expect(trackerMode(true, 'open', false)).toEqual(full);
    expect(trackerMode(false, 'closed', false)).toEqual({ compact: true, sticky: true, pinned: false });
    expect(trackerMode(true, 'closed', false)).toEqual({ compact: true, sticky: true, pinned: false });
  });

  it("is always full in a companion's turn", () => {
    expect(trackerMode(true, null, true)).toEqual(full);
    expect(trackerMode(false, 'closed', true)).toEqual(full);
  });

  it('opens what looks compact and closes what looks full', () => {
    expect(trackerToggle(trackerMode(true, null, false))).toBe('open');
    expect(trackerToggle(trackerMode(false, 'closed', false))).toBe('open');
    expect(trackerToggle(trackerMode(false, null, false))).toBe('closed');
    expect(trackerToggle(trackerMode(true, 'open', false))).toBe('closed');
  });

  it('forgets an opened tracker back at the top, but remembers a closed one', () => {
    expect(trackerChoiceAt(true, 'open')).toBe('open');
    expect(trackerChoiceAt(false, 'open')).toBeNull();
    expect(trackerChoiceAt(false, 'closed')).toBe('closed');
    expect(trackerChoiceAt(true, null)).toBeNull();
  });
});
