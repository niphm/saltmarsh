import { describe, expect, it } from 'vitest';
import { ability, item, pickle, spell, tidewick } from './fixtures';
import { deleteEdit, editForm, saveEdit, type EditForm, type EditTarget } from './forms';

const form = (f: EditForm | null): EditForm => {
  if (!f) throw new Error('No form');
  return f;
};
/** Open a form, change some values, save it: what a player does. */
function fill(c: ReturnType<typeof tidewick>, t: EditTarget, changes: Record<string, string | number | boolean | null>) {
  const f = form(editForm(c, t));
  return saveEdit(c, t, { ...f.values, ...changes });
}

describe('character details', () => {
  it('fills the form from the character', () => {
    const f = form(editForm(tidewick(), { kind: 'character' }));
    expect(f.title).toBe('Character details');
    expect(f.canDelete).toBe(false);
    expect(f.values).toMatchObject({ name: 'Tidewick Greyholt', level: 4, hpMax: 26, cha: tidewick().abilities.cha, spellAbility: 'cha' });
    expect(f.fields.map((x) => x.key)).toEqual([
      'name', 'className', 'species', 'background', 'level', 'prof', 'hpMax', 'hitDie', 'ac', 'speed', 'initBonus', 'attacks',
      'str', 'dex', 'con', 'int', 'wis', 'cha', 'spellAbility',
    ]);
  });

  it('saves the details and keeps numbers in range', () => {
    const c = tidewick();
    expect(fill(c, { kind: 'character' }, { name: '  Tidewick  ', level: 25, str: 0, attacks: null, spellAbility: 'str' })).toEqual({
      ok: true,
      message: 'Character details saved.',
    });
    expect(c.name).toBe('Tidewick');
    expect(c.level).toBe(20);
    expect(c.abilities.str).toBe(1);
    expect(c.attacks).toBe(1); // an empty box keeps the old value
    expect(c.spellAbility).toBe(''); // Strength isn't a spellcasting ability
  });

  it('brings the proficiency bonus for a new level, unless it was changed by hand', () => {
    const c = tidewick();
    fill(c, { kind: 'character' }, { level: 5 });
    expect(c.prof).toBe(3);
    fill(c, { kind: 'character' }, { level: 9, prof: 7 });
    expect(c.prof).toBe(7);
    fill(c, { kind: 'character' }, { prof: 2 });
    expect([c.level, c.prof]).toEqual([9, 2]);
  });

  it('needs a name', () => {
    const c = tidewick();
    expect(fill(c, { kind: 'character' }, { name: '   ' })).toEqual({ ok: false, error: 'Give your character a name.' });
  });

  it('keeps hit points below a new maximum, and full stays full', () => {
    const c = tidewick(); // 22 of 26
    fill(c, { kind: 'character' }, { hpMax: 20 });
    expect(c.hp).toMatchObject({ cur: 20, max: 20 });
    fill(c, { kind: 'character' }, { hpMax: 30 });
    expect(c.hp).toMatchObject({ cur: 30, max: 30 });
    c.hp.cur = 12;
    fill(c, { kind: 'character' }, { hpMax: 40 });
    expect(c.hp).toMatchObject({ cur: 12, max: 40 });
  });
});

describe('spell slots', () => {
  it('saves slots 0 to 9 and never leaves more used than there are', () => {
    const c = tidewick(); // 4 first-level slots, 1 used
    const f = form(editForm(c, { kind: 'slots' }));
    expect(f.fields).toHaveLength(9);
    expect(f.fields[0]?.label).toBe('1st level');
    expect(saveEdit(c, { kind: 'slots' }, { ...f.values, s0: 0, s2: 12 })).toEqual({ ok: true, message: 'Spell slots saved.' });
    expect(c.slots.slice(0, 3)).toEqual([0, 3, 9]);
    expect(c.slotsUsed[0]).toBe(0);
  });
});

describe('abilities', () => {
  it('adds an ability', () => {
    const c = tidewick();
    const f = form(editForm(c, { kind: 'ability' }));
    expect(f.title).toBe('Add ability');
    expect(f.canDelete).toBe(false);
    expect(f.fields.find((x) => x.key === 'resId')?.options?.map((o) => o.label)).toEqual(['None', 'Sorcery points', 'Favored by the Gods']);
    expect(saveEdit(c, { kind: 'ability' }, { ...f.values, name: 'Second Wind', cost: 'bonus', resId: 'fav', resCost: 0 })).toEqual({
      ok: true,
      message: 'Added Second Wind.',
    });
    expect(ability(c, 'Second Wind')).toMatchObject({ cost: 'bonus', resId: 'fav', resCost: 1, attack: false, grants: '' });
  });

  it('edits an ability and drops a resource that no longer exists', () => {
    const c = tidewick();
    const id = ability(c, 'Dagger').id;
    expect(form(editForm(c, { kind: 'ability', id })).title).toBe('Edit ability');
    expect(fill(c, { kind: 'ability', id }, { detail: '+5 to hit', resId: 'nope', cost: 'teleport' })).toEqual({ ok: true, message: 'Saved Dagger.' });
    expect(ability(c, 'Dagger')).toMatchObject({ id, detail: '+5 to hit', resId: '', cost: 'action', attack: true });
  });

  it('needs a name', () => {
    expect(saveEdit(tidewick(), { kind: 'ability' }, { name: '' })).toEqual({ ok: false, error: 'Give it a name.' });
  });

  it('deletes an ability', () => {
    const c = tidewick();
    const id = ability(c, 'Dagger').id;
    expect(deleteEdit(c, { kind: 'ability', id })).toEqual({ ok: true, message: 'Deleted Dagger.' });
    expect(c.actions.some((a) => a.id === id)).toBe(false);
    expect(deleteEdit(c, { kind: 'ability', id }).ok).toBe(false);
  });

  it('has no form for something that is gone', () => {
    expect(editForm(tidewick(), { kind: 'ability', id: 'gone' })).toBeNull();
  });
});

describe('spells', () => {
  it('adds a prepared 1st level spell by default', () => {
    const c = tidewick();
    const f = form(editForm(c, { kind: 'spell' }));
    expect(f.values).toMatchObject({ level: 1, prepared: true, conc: false });
    fill(c, { kind: 'spell' }, { name: 'Sleep', level: 12 });
    expect(spell(c, 'Sleep')).toMatchObject({ level: 9, prepared: true });
  });

  it('edits and deletes a spell', () => {
    const c = tidewick();
    const id = spell(c, 'Bless').id;
    fill(c, { kind: 'spell', id }, { prepared: false });
    expect(spell(c, 'Bless')).toMatchObject({ prepared: false, conc: true });
    expect(deleteEdit(c, { kind: 'spell', id })).toEqual({ ok: true, message: 'Deleted Bless.' });
  });
});

describe('items', () => {
  it('starts a consumable from Add consumable and gear from Add item', () => {
    const c = tidewick();
    expect(form(editForm(c, { kind: 'item', consumable: true }))).toMatchObject({ title: 'Add consumable', values: { consumable: true, cost: 'bonus' } });
    expect(form(editForm(c, { kind: 'item' }))).toMatchObject({ title: 'Add item', values: { consumable: false } });
  });

  it('wears a new item, unequipping what was on that spot', () => {
    const c = tidewick();
    expect(fill(c, { kind: 'item' }, { name: 'Wand', slot: 'main' })).toEqual({ ok: true, message: 'Added Wand. Light crossbow unequipped.' });
    expect(item(c, 'Wand').slot).toBe('main');
    expect(item(c, 'Light crossbow').slot).toBe('');
  });

  it('lists the body spots from head to feet', () => {
    const f = form(editForm(tidewick(), { kind: 'item' }));
    expect(f.fields.find((x) => x.key === 'slot')?.options?.map((o) => o.value)).toEqual([
      '', 'head', 'neck', 'back', 'body', 'hands', 'waist', 'main', 'off', 'ring1', 'ring2', 'feet', 'other',
    ]);
  });

  it('never wears a consumable', () => {
    const c = tidewick();
    fill(c, { kind: 'item', id: item(c, 'Dagger').id }, { consumable: true });
    expect(item(c, 'Dagger')).toMatchObject({ consumable: true, slot: '' });
  });

  it('takes an item off when set to Not equipped', () => {
    const c = tidewick();
    fill(c, { kind: 'item', id: item(c, 'Sea boots').id }, { slot: '' });
    expect(item(c, 'Sea boots').slot).toBe('');
  });

  it('deletes an item', () => {
    const c = tidewick();
    expect(deleteEdit(c, { kind: 'item', id: item(c, 'Rations').id })).toEqual({ ok: true, message: 'Deleted Rations.' });
  });
});

describe('resources', () => {
  it('adds a resource with none used', () => {
    const c = tidewick();
    fill(c, { kind: 'resource' }, { name: 'Ki', max: 4, reset: 'short' });
    expect(c.resources.find((r) => r.name === 'Ki')).toMatchObject({ max: 4, used: 0, reset: 'short' });
  });

  it('keeps used within a smaller maximum', () => {
    const c = tidewick(); // Sorcery points 1 of 4 used
    c.resources[0]!.used = 3;
    fill(c, { kind: 'resource', id: 'sp' }, { max: 2 });
    expect(c.resources[0]).toMatchObject({ max: 2, used: 2 });
  });

  it('deleting a resource unlinks the abilities that spent it', () => {
    const c = tidewick();
    expect(deleteEdit(c, { kind: 'resource', id: 'sp' })).toEqual({ ok: true, message: 'Deleted Sorcery points.' });
    expect(ability(c, 'Quickened Spell').resId).toBe('');
  });
});

describe('features', () => {
  it('adds, edits and deletes a feature', () => {
    const c = tidewick();
    fill(c, { kind: 'feature' }, { name: 'Darkvision', desc: ' 60 ft. ' });
    const f = c.features.find((x) => x.name === 'Darkvision')!;
    expect(f.desc).toBe('60 ft.');
    fill(c, { kind: 'feature', id: f.id }, { name: 'Superior Darkvision' });
    expect(c.features.find((x) => x.id === f.id)?.name).toBe('Superior Darkvision');
    expect(deleteEdit(c, { kind: 'feature', id: f.id })).toEqual({ ok: true, message: 'Deleted Superior Darkvision.' });
  });
});

describe('companions', () => {
  it('adds a companion at full hit points with its own turn', () => {
    const c = tidewick();
    const f = form(editForm(c, { kind: 'companion' }));
    expect(f.values).toMatchObject({ hpMax: 5, ac: 12, speed: 30, attacks: 1 });
    fill(c, { kind: 'companion' }, { name: 'Hoot', kind: 'Owl familiar', hpMax: 1 });
    expect(c.companions[1]).toMatchObject({ name: 'Hoot', kind: 'Owl familiar', hp: { cur: 1, max: 1 }, actions: [], portrait: '' });
    expect(c.companions[1]?.turn).toMatchObject({ a: false, b: false, r: false });
  });

  it('edits and removes a companion', () => {
    const c = tidewick();
    const id = pickle(c).id;
    fill(c, { kind: 'companion', id }, { hpMax: 9, attacks: 2 });
    expect(pickle(c)).toMatchObject({ hp: { cur: 9, max: 9 }, attacks: 2 });
    expect(deleteEdit(c, { kind: 'companion', id })).toEqual({ ok: true, message: 'Removed Pickle.' });
    expect(c.companions).toHaveLength(0);
  });

  it("adds, edits and deletes a companion's action", () => {
    const c = tidewick();
    const companionId = pickle(c).id;
    expect(form(editForm(c, { kind: 'companionAction', companionId })).title).toBe('Add an action for Pickle');
    fill(c, { kind: 'companionAction', companionId }, { name: 'Splash', cost: 'bonus' });
    const x = pickle(c).actions.find((a) => a.name === 'Splash')!;
    expect(x.cost).toBe('bonus');
    expect(form(editForm(c, { kind: 'companionAction', companionId, id: x.id })).title).toBe("Edit Pickle's action");
    expect(deleteEdit(c, { kind: 'companionAction', companionId, id: x.id })).toEqual({ ok: true, message: 'Deleted Splash.' });
    expect(editForm(c, { kind: 'companionAction', companionId: 'gone' })).toBeNull();
  });
});
