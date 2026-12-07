import { exampleCharacter } from '../model/example';
import { PC, type AbilityKey, type Character, type CoinKey, type Cost, type SkinId } from '../model/types';
import {
  addCondition,
  adjustCompanionHp,
  adjustItemQty,
  adjustPool,
  castPlan,
  castSpell,
  castWarnings,
  changeCoins,
  changeHp,
  coinView,
  deleteCharacterWarning,
  deleteEdit,
  doneAttacking,
  editForm,
  endCombat,
  endEffect,
  equipChoices,
  equipItem,
  keepCharacter,
  move,
  newCharacter,
  nextRound,
  removeCondition,
  resolveActor,
  rest,
  restWarning,
  saveEdit,
  setBodySex,
  setBodySize,
  setNotes,
  setPortrait,
  setSkin,
  setSpot,
  spotChoices,
  spotLabel,
  toggleCoin,
  toggleSave,
  toggleSkill,
  unequipItem,
  useAbility,
  useCompanionAction,
  useItem,
  useUniversal,
  withoutCharacter,
  type CastLevel,
  type ChoiceOption,
  type CoinType,
  type EditForm,
  type EditTarget,
  type FormValues,
  type HpChange,
  type MenuCommand,
  type PoolView,
  type RestKind,
  type Result,
} from '../rules';
import type { BodySpotKey } from '../data/bodies';
import { loadCharacters, loadCurrentId, saveCharacters, saveCurrentId } from './storage';

export type Dialog =
  | { kind: 'menu'; actorId: string; coin: CoinKey }
  | { kind: 'cast'; spellId: string }
  | { kind: 'confirm'; title: string; message: string; confirmLabel: string; onConfirm: () => void; danger?: boolean }
  | { kind: 'choose'; title: string; message: string; options: ChoiceOption[]; onChoose: (value: string) => void }
  | { kind: 'form'; target: EditTarget; form: EditForm };

/** Tabs under the header. */
export type TabId = 'actions' | 'spells' | 'items' | 'gear' | 'companions' | 'sheet';

export interface Toast {
  id: number;
  message: string;
  undo: boolean;
}

export type SaveStatus = 'local' | 'error';
export const SAVE_LABEL: Record<SaveStatus, string> = {
  local: 'Saved on this device only',
  error: "Couldn't save on this device",
};

const TOAST_MS = { undo: 7000, plain: 4500 };

/**
 * App state. Characters are plain objects held raw and replaced on every change (never deep-mutated),
 * so the previous object is the one-level Undo snapshot and anything can go straight to storage.
 */
class AppState {
  characters = $state.raw<Character[]>([]);
  currentId = $state('');
  /** Whose turn the combat card shows: the character (PC) or a companion id. */
  actorId = $state<string>(PC);
  dialog = $state.raw<Dialog | null>(null);
  toast = $state.raw<Toast | null>(null);
  saveStatus = $state<SaveStatus>('local');
  tab = $state<TabId>('actions');
  /** Edit mode: Add and Edit buttons, themes, portraits, proficiency and the body switches. */
  edit = $state(false);

  current: Character = $derived(this.characters.find((c) => c.id === this.currentId) ?? (this.characters[0] as Character));
  actor = $derived(resolveActor(this.current, this.actorId));

  private undoSnapshot: Character | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;
  private toastSeq = 0;

  constructor() {
    let list = loadCharacters();
    if (!list.length) list = [exampleCharacter()];
    this.characters = list;
    const last = loadCurrentId();
    this.currentId = (list.find((c) => c.id === last) ?? (list[0] as Character)).id;
  }

  /* ---------- core: run a rules function on a copy, commit on success ---------- */

  run(fn: (draft: Character) => Result, opts: { actor?: string } = {}): boolean {
    const r = this.apply(fn, opts);
    if (!r.ok) this.showToast(r.error, false);
    return r.ok;
  }

  /** As run, but a failure is returned for the caller to show (a form shows it beside its buttons). */
  private apply(fn: (draft: Character) => Result, opts: { actor?: string } = {}): Result {
    const prev = this.current;
    const draft = structuredClone(prev);
    const r = fn(draft);
    if (!r.ok) return r;
    draft.example = false;
    this.replace(draft);
    this.undoSnapshot = prev;
    if (opts.actor !== undefined) this.actorId = opts.actor;
    if (r.message) this.showToast(r.message, true);
    else this.hideToast(); // a silent change: don't leave an Undo on screen that would undo it instead
    return r;
  }

  undo(): void {
    const prev = this.undoSnapshot;
    if (!prev) return;
    this.undoSnapshot = null;
    this.replace(prev);
    this.hideToast();
  }

  private replace(c: Character): void {
    this.characters = this.characters.map((x) => (x.id === c.id ? c : x));
    this.persist();
  }

  private persist(): void {
    this.saveStatus = saveCharacters(this.characters) ? 'local' : 'error';
    saveCurrentId(this.currentId);
  }

  /* ---------- toast ---------- */

  showToast(message: string, undo: boolean): void {
    clearTimeout(this.toastTimer);
    this.toast = { id: ++this.toastSeq, message, undo };
    this.toastTimer = setTimeout(() => this.hideToast(), undo ? TOAST_MS.undo : TOAST_MS.plain);
  }

  hideToast(): void {
    clearTimeout(this.toastTimer);
    this.toast = null;
  }

  /* ---------- dialogs ---------- */

  /** Close a dialog. Pass the dialog that is closing so a late close event can't close the next one. */
  closeDialog(which?: Dialog | null): void {
    if (which === undefined || this.dialog === which) this.dialog = null;
  }

  /** Ask before doing something. `danger` marks a confirm button that destroys something. */
  confirm(title: string, message: string, confirmLabel: string, onConfirm: () => void, danger = false): void {
    this.dialog = { kind: 'confirm', title, message, confirmLabel, onConfirm, danger };
  }

  selectCharacter(id: string): void {
    if (!this.characters.some((c) => c.id === id)) return;
    this.currentId = id;
    this.actorId = PC;
    this.undoSnapshot = null;
    this.hideToast();
    saveCurrentId(id);
  }

  /* ---------- combat card ---------- */

  setActor(id: string): void {
    this.actorId = id;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  openCoin(coin: CoinKey): void {
    if (coinView(this.current, this.actor.id, coin).state === 'none') return;
    this.dialog = { kind: 'menu', actorId: this.actor.id, coin };
  }

  takeOption(cmd: MenuCommand): void {
    this.closeDialog();
    switch (cmd.type) {
      case 'ability':
        this.run((c) => useAbility(c, cmd.id), { actor: PC });
        break;
      case 'companionAction':
        this.run((c) => useCompanionAction(c, cmd.companionId, cmd.actionId), { actor: cmd.companionId });
        break;
      case 'cast':
        this.requestCast(cmd.spellId, true);
        break;
      case 'item':
        this.run((c) => useItem(c, cmd.id), { actor: PC });
        break;
      case 'universal':
        this.run((c) => useUniversal(c, cmd.actorId, cmd.name), { actor: cmd.actorId });
        break;
    }
  }

  menuFooter(actorId: string, coin: CoinKey, action: 'toggle' | 'doneAttacking'): void {
    this.closeDialog();
    this.run((c) => (action === 'toggle' ? toggleCoin(c, actorId, coin) : doneAttacking(c, actorId)));
  }

  nextRound(): void {
    this.run(nextRound);
  }

  endCombat(): void {
    this.run(endCombat);
  }

  move(feet: number): void {
    const id = this.actor.id;
    this.run((c) => move(c, id, feet));
  }

  endEffect(id: string): void {
    this.run((c) => endEffect(c, id));
  }

  adjustPool(kind: PoolView['kind'], key: string, delta: 1 | -1): void {
    this.run((c) => adjustPool(c, kind, key, delta));
  }

  adjustCompanionHp(companionId: string, delta: number): void {
    this.run((c) => adjustCompanionHp(c, companionId, delta));
  }

  useCompanionAction(companionId: string, actionId: string): void {
    this.run((c) => useCompanionAction(c, companionId, actionId), { actor: companionId });
  }

  /* ---------- header ---------- */

  /** Damage, Heal or Temp. Returns true when it changed something (so the amount box can clear). */
  changeHp(kind: HpChange, amount: number): boolean {
    return this.run((c) => changeHp(c, kind, amount));
  }

  addCondition(name: string): void {
    this.run((c) => addCondition(c, name));
  }

  removeCondition(name: string): void {
    this.run((c) => removeCondition(c, name));
  }

  /* ---------- Actions tab ---------- */

  useAbility(id: string): void {
    this.run((c) => useAbility(c, id));
  }

  useUniversal(name: string): void {
    this.run((c) => useUniversal(c, PC, name));
  }

  /* ---------- Inventory, Equipped and Sheet tabs ---------- */

  /** Add or Spend in the coin purse. Returns true when it changed something (so the amount box can clear). */
  changeCoins(kind: 'add' | 'spend', amount: number, type: CoinType): boolean {
    return this.run((c) => changeCoins(c, kind, amount, type));
  }

  adjustItemQty(id: string, delta: number): void {
    this.run((c) => adjustItemQty(c, id, delta));
  }

  useItem(id: string): void {
    this.run((c) => useItem(c, id));
  }

  /** Equip or Unequip from the Inventory. Equipping asks where it goes. */
  toggleEquip(id: string): void {
    const x = this.current.items.find((i) => i.id === id);
    if (!x) return;
    if (x.slot) {
      this.run((c) => unequipItem(c, id));
      return;
    }
    this.dialog = {
      kind: 'choose',
      title: `Equip ${x.name}`,
      message: 'Where is it worn or held?',
      options: equipChoices(this.current, id),
      onChoose: (spot) => this.run((c) => equipItem(c, id, spot as BodySpotKey | 'other')),
    };
  }

  /** A spot on the body: choose what goes there. */
  pickSpot(spot: BodySpotKey): void {
    this.dialog = {
      kind: 'choose',
      title: spotLabel(spot),
      message: 'Choose what goes here. An item worn somewhere else moves to this spot.',
      options: spotChoices(this.current, spot),
      onChoose: (itemId) => this.run((c) => setSpot(c, spot, itemId)),
    };
  }

  setNotes(notes: string): void {
    if (notes !== this.current.notes) this.run((c) => setNotes(c, notes));
  }

  /* ---------- casting ---------- */

  /** A Cast tap: cast now, or open the slot dialog. */
  requestCast(spellId: string, fromMenu: boolean): void {
    const s = this.current.spells.find((x) => x.id === spellId);
    if (!s) return;
    const plan = castPlan(this.current, s, fromMenu);
    if (plan.kind === 'now') this.cast(spellId, plan.level, plan.cost);
    else this.dialog = { kind: 'cast', spellId };
  }

  /** Cast at a level, asking first if there are warnings. */
  cast(spellId: string, level: CastLevel, cost: Cost): void {
    const s = this.current.spells.find((x) => x.id === spellId);
    if (!s) return;
    const go = () => this.run((c) => castSpell(c, spellId, level, cost), { actor: PC });
    const warnings = castWarnings(this.current, s, level, cost);
    if (warnings.length) this.confirm('Before you cast', warnings.join(' '), 'Cast anyway', go);
    else {
      this.closeDialog();
      go();
    }
  }

  /* ---------- edit mode ---------- */

  toggleEdit(): void {
    this.edit = !this.edit;
  }

  /** Open the Add or Edit form for something. */
  openEdit(target: EditTarget): void {
    const form = editForm(this.current, target);
    if (!form) {
      this.showToast("That's gone.", false);
      return;
    }
    this.dialog = { kind: 'form', target, form };
  }

  /** Save a form. Returns the problem to show in the form, or '' when saved (and the form closes). */
  saveForm(d: Extract<Dialog, { kind: 'form' }>, values: FormValues): string {
    const r = this.apply((c) => saveEdit(c, d.target, values));
    if (!r.ok) return r.error;
    this.closeDialog(d);
    return '';
  }

  deleteFromForm(d: Extract<Dialog, { kind: 'form' }>): void {
    this.closeDialog(d);
    const t = d.target;
    // Removing the companion whose turn is showing goes back to the character.
    const back = t.kind === 'companion' && t.id === this.actorId ? { actor: PC } : {};
    this.run((c) => deleteEdit(c, t), back);
  }

  setSkin(skin: SkinId): void {
    if (skin !== this.current.skin) this.run((c) => setSkin(c, skin));
  }

  keepCharacter(): void {
    this.run(keepCharacter);
  }

  toggleSave(key: AbilityKey): void {
    this.run((c) => toggleSave(c, key));
  }

  toggleSkill(name: string): void {
    this.run((c) => toggleSkill(c, name));
  }

  setBodySex(sex: 'm' | 'f'): void {
    if (sex !== this.current.bodySex) this.run((c) => setBodySex(c, sex));
  }

  setBodySize(size: 's' | 'm' | 'l'): void {
    if (size !== this.current.bodySize) this.run((c) => setBodySize(c, size));
  }

  /** A picture for the character (PC) or a companion, already cropped to a data URL. */
  setPortrait(target: string, dataUrl: string): void {
    this.run((c) => setPortrait(c, target, dataUrl));
  }

  /** A new blank character, in edit mode, with its details form open. */
  newCharacter(): void {
    const c = newCharacter(this.current);
    this.characters = [...this.characters, c];
    this.selectCharacter(c.id);
    this.persist();
    this.edit = true;
    this.tab = 'actions';
    this.openEdit({ kind: 'character' });
  }

  /** Delete the character on screen, after asking. There is no Undo for this. */
  deleteCharacter(): void {
    const c = this.current;
    const w = deleteCharacterWarning(c);
    this.confirm(w.title, w.message, w.confirmLabel, () => {
      const list = withoutCharacter(this.characters, c.id);
      this.characters = list;
      this.currentId = (list[0] as Character).id;
      this.actorId = PC;
      this.undoSnapshot = null;
      this.persist();
      this.showToast(`Deleted ${c.name}.`, false);
    }, true);
  }

  /* ---------- rests ---------- */

  rest(kind: RestKind): void {
    const go = () => this.run((c) => rest(c, kind));
    const w = restWarning(this.current, kind);
    if (w) this.confirm(w.title, w.message, 'Rest anyway', go);
    else go();
  }
}

export const app = new AppState();
