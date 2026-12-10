import { exampleCharacter } from '../model/example';
import { authErrorMessage, emailToUsername, normalizeUsername, parseHandoff, passwordProblem, usernameProblem, usernameToEmail } from '../cloud/account';
import { db } from '../cloud/client';
import { AdminSaver, adminStatus, allCharacters, fetchCharacter, saveTestMode, type AdminCharacter } from '../cloud/admin';
import { history } from '../cloud/history.svelte';
import { party } from '../cloud/party.svelte';
import { newId } from '../model/character';
import { portraits } from '../cloud/portraits.svelte';
import { CloudSync, type SyncHost } from '../cloud/sync';
import { PC, type AbilityKey, type Character, type CoinKey, type Cost, type SkinId, type TodoItem } from '../model/types';
import {
  historyEntry,
  historyNote,
  type HistoryEntry,
  doneTodo,
  levelUp,
  type LevelChoice,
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
  giveChoices,
  giveItem,
  groupCoinDelta,
  groupCoinMessage,
  groupCopyOf,
  groupItemForm,
  readGroupItem,
  takeItem,
  endConcentration,
  endEffect,
  equipChoices,
  equipItem,
  keepCharacter,
  longRest,
  move,
  newCharacter,
  nextRound,
  removeCondition,
  resolveActor,
  restWarning,
  saveEdit,
  setBodySex,
  setDeathSaves,
  setBodySize,
  setNotes,
  setPortrait,
  setSkin,
  setSpot,
  shortRest,
  shortRestView,
  spotChoices,
  spotLabel,
  swapPortrait,
  toggleCoin,
  toggleFavorite,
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
  type FavKind,
  type FormValues,
  type HpChange,
  type MenuCommand,
  type PoolView,
  type RestKind,
  type Result,
  type ShortRestPlan,
  importOld,
  oldImportPreview,
  readOldData,
  backupStore,
  type OldData,
} from '../rules';
import type { BodySpotKey } from '../data/bodies';
import { tapGuard } from './tapGuard';
import {
  loadOldImport,
  clearTourSeen,
  loadTourSeen,
  saveTourSeen,
  takeHandoff,
  readOldKey,
  saveOldImport,
  clearDevice,
  loadAccount,
  loadCharacters,
  loadCurrentId,
  saveAccount,
  saveCharacters,
  saveCurrentId,
  saveSyncState,
  type Account,
} from './storage';

export type Dialog =
  | { kind: 'menu'; actorId: string; coin: CoinKey }
  | { kind: 'cast'; spellId: string }
  | { kind: 'confirm'; title: string; message: string; confirmLabel: string; onConfirm: () => void; danger?: boolean }
  | { kind: 'choose'; title: string; message: string; options: ChoiceOption[]; onChoose: (value: string) => void }
  | { kind: 'form'; target: EditTarget; form: EditForm }
  | { kind: 'shortRest' }
  /** Bringing a character's data over from the old tracker. */
  | { kind: 'oldImport'; data: OldData; from: 'device' | 'file' }
  /** The level-up wizard. */
  | { kind: 'levelUp' }
  /** The how-to videos: the list, or straight to one (`play`, a video id). */
  | { kind: 'videos'; play?: string };

/** Tabs under the header. */
export type TabId = 'actions' | 'spells' | 'items' | 'gear' | 'companions' | 'sheet' | 'journal' | 'history';

export interface Toast {
  id: number;
  message: string;
  undo: boolean;
}

export type SaveStatus = 'connecting' | 'saving' | 'cloud' | 'offline' | 'error' | 'device';
export const SAVE_LABEL: Record<SaveStatus, string> = {
  connecting: 'Connecting to cloud save',
  saving: 'Saving',
  cloud: 'Saved to cloud',
  offline: 'Offline. Changes kept on this device',
  error: 'Cloud save failed. Changes kept on this device',
  device: "Couldn't save on this device",
};

const TOAST_MS = { undo: 10000, plain: 6000 };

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
  saveStatus = $state<SaveStatus>('connecting');
  /** Who the characters on this device belong to (kept, so the app opens signed in while offline). */
  account = $state.raw<Account | null>(loadAccount());
  /** Show the sign-in screen. */
  needsSignIn = $state(false);
  tab = $state<TabId>('actions');
  /** Edit mode: Add and Edit buttons, themes, portraits, proficiency and the body switches. */
  edit = $state(false);
  /** The Inventory tab shows this character's things or the group's. */
  inventory = $state<'mine' | 'group'>('mine');

  /** This login is an admin (David's): it can open every player's character. Checked on the server. */
  isAdmin = $state(false);
  /** Admin mode: the character list also offers other players' characters. */
  adminMode = $state(false);
  /** Test mode (admins): history made now is marked test and shown only in test mode. */
  testMode = $state(false);
  /** Every player's characters, for the admin's list. */
  adminList = $state.raw<AdminCharacter[]>([]);
  /** Other players' characters open in admin mode, by id. Never saved on this device or synced as this player's. */
  foreign = $state.raw<Record<string, AdminCharacter>>({});

  current: Character = $derived(this.characters.find((c) => c.id === this.currentId) ?? (this.characters[0] as Character));

  /** Old tracker data for this character found on this device (the old pages saved to this site's storage). */
  oldFound: OldData | null = $derived(this.current && !this.current.example ? readOldData(this.current, readOldKey) : null);
  /** Characters whose old data was brought over or put off on this device. */
  oldSeen = $state(loadOldImport());
  /** The highlights notice was closed (until the next sign-in). */
  tourSeen = $state(loadTourSeen());
  /** The one-time "Found your old tracker data" card. */
  oldCard = $derived(!!this.oldFound && !this.oldSeen[this.current.id]);
  /** Came here from the old tracker's "New" button: offer its data once this player's character is in. */
  fromOld = $state(false);
  /** Signing in with the session the old tracker's button brought. */
  handingOff = $state(false);
  /** Time to offer the old tracker's data to a player who came from it: signed in, cloud save caught up, no dialog open. */
  arrivalReady = $derived(
    this.fromOld && !this.needsSignIn && !this.handingOff && this.saveStatus !== 'connecting' && !this.dialog && !!this.current && !this.current.example,
  );
  actor = $derived(resolveActor(this.current, this.actorId));

  private undoSnapshot: Character | null = null;
  private sync: CloudSync | null = null;
  private adminSaver = new AdminSaver({
    find: (id) => this.characters.find((c) => c.id === id),
    ownerOf: (id) => this.foreign[id]?.owner ?? '',
    swapPortrait: (id, from, to) => this.swapPortrait(id, from, to),
    failed: (message) => this.showToast(message, false),
  });
  private toastTimer: ReturnType<typeof setTimeout> | undefined;
  private toastSeq = 0;
  private toastHeld = false;
  /** A quick second tap on the same Cast or Use button is ignored. */
  private tap = tapGuard();

  constructor() {
    let list = loadCharacters();
    if (!list.length) list = [exampleCharacter()];
    this.characters = list;
    const last = loadCurrentId();
    this.currentId = (list.find((c) => c.id === last) ?? (list[0] as Character)).id;
    this.needsSignIn = !this.account;
    if (this.account) this.sync = new CloudSync(this.account.id, this.syncHost);
    if (typeof window !== 'undefined') this.watchSession();
  }

  /* ---------- core: run a rules function on a copy, commit on success ---------- */

  run(fn: (draft: Character) => Result, opts: { actor?: string; undo?: boolean } = {}): boolean {
    const r = this.apply(fn, opts);
    if (!r.ok) this.showToast(r.error, false);
    return r.ok;
  }

  /** As run, but a failure is returned for the caller to show (a form shows it beside its buttons). */
  private apply(fn: (draft: Character) => Result, opts: { actor?: string; undo?: boolean } = {}): Result {
    const prev = this.current;
    const draft = structuredClone(prev);
    const r = fn(draft);
    if (!r.ok) return r;
    draft.example = false;
    this.replace(draft);
    // A change tied to shared data (the group inventory) can't be undone here alone: no Undo for it.
    const undo = opts.undo !== false;
    this.undoSnapshot = undo ? prev : null;
    // History: held back while Undo could take the change away. Otherwise the last entry can go up now.
    const entry = historyEntry(prev, draft, r.message, newId(), new Date());
    if (entry) history.record(this.stamp(entry), undo);
    else history.release();
    if (opts.actor !== undefined) this.actorId = opts.actor;
    if (r.message) this.showToast(r.message, undo);
    else this.hideToast(); // a silent change: don't leave an Undo on screen that would undo it instead
    return r;
  }

  undo(): void {
    const prev = this.undoSnapshot;
    if (!prev) return;
    this.undoSnapshot = null;
    history.dropHeld(); // an undone change isn't kept in the history
    this.replace(prev);
    this.showToast('Undone.', false);
  }

  private replace(c: Character): void {
    this.characters = this.characters.map((x) => (x.id === c.id ? c : x));
    this.persist();
    if (this.foreign[c.id]) this.adminSaver.changed(c.id);
    else this.sync?.changed(c.id);
  }

  /** A history entry in test mode is marked test; one for another player's character names its player. */
  private stamp(e: HistoryEntry): HistoryEntry {
    const other = this.foreign[e.characterId];
    return { ...e, ...(this.testMode ? { test: true } : {}), ...(other ? { owner: other.owner } : {}) };
  }

  /** This player's own characters (not other players' ones open in admin mode). */
  get own(): Character[] {
    return this.characters.filter((c) => !this.foreign[c.id]);
  }

  /** Save on this device. Cloud save follows (see CloudSync). Other players' characters aren't kept here. */
  private persist(): void {
    if (!saveCharacters(this.own)) this.saveStatus = 'device';
    else if (this.saveStatus === 'device') this.saveStatus = 'saving';
    saveCurrentId(this.currentId);
  }

  /* ---------- sign-in and cloud save ---------- */

  private readonly syncHost: SyncHost = {
    characters: () => this.own,
    applyRemote: (take, remove) => this.applyRemote(take, remove),
    swapPortrait: (id, from, to) => this.swapPortrait(id, from, to),
    status: (s) => {
      if (this.saveStatus !== 'device') this.saveStatus = s;
    },
  };

  /** Open with the saved session if there is one; follow sign-outs, coming online and coming back to the app. */
  private watchSession(): void {
    db.auth.onAuthStateChange((event) => {
      // Supabase asks that its client isn't called from inside this callback.
      if (event === 'SIGNED_OUT') setTimeout(() => this.sessionEnded(), 0);
    });
    const handoff = parseHandoff(takeHandoff(), Date.now());
    if (handoff) this.fromOld = true;
    if (handoff?.session) void this.adoptSession(handoff.session);
    else void this.resumeSession();
    window.addEventListener('online', () => {
      portraits.retry();
      void this.resumeSession();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.sync?.refresh();
        void party.load();
      }
    });
  }

  /** Check the saved session. Offline, carry on with the characters on this device. */
  private async resumeSession(): Promise<void> {
    if (!this.account) return;
    try {
      const { data, error } = await db.auth.getSession();
      if (data.session) this.startCloud(data.session.user.id, emailToUsername(data.session.user.email) || this.account.username);
      else if (!error) this.sessionEnded();
      else this.syncHost.status('offline');
    } catch {
      this.syncHost.status('offline');
    }
  }

  /** Sign in with the session the old tracker's button brought. If that fails, carry on as if it hadn't come. */
  private async adoptSession(session: { access_token: string; refresh_token: string }): Promise<void> {
    this.handingOff = true;
    let done = false;
    try {
      const { data, error } = await db.auth.setSession(session);
      if (!error && data.user) {
        await this.signedIn(data.user.id, emailToUsername(data.user.email));
        done = true;
      }
    } catch {
      // fall back below
    }
    this.handingOff = false;
    if (!done) await this.resumeSession();
  }

  /** The session ended somewhere else (expired, or the password was reset). Ask to sign in again. */
  private sessionEnded(): void {
    if (!this.account || this.needsSignIn) return;
    this.sync?.stop();
    this.sync = null;
    party.stop();
    history.stop();
    this.resetAdmin();
    this.needsSignIn = true;
    this.closeDialog();
  }

  private async signedIn(id: string, username: string): Promise<void> {
    // Each sign-in offers the tour again (David, 2026-12-09).
    this.tourSeen = false;
    clearTourSeen();
    if (this.account && this.account.id !== id) {
      // A different player on this device: the last player's pictures go too.
      this.sync?.stop();
      this.sync = null;
      await portraits.clear();
    }
    this.startCloud(id, username);
  }

  private startCloud(id: string, username: string): void {
    // Characters (and history waiting to go up) left by a different player whose session ended: not this player's.
    if (this.account && this.account.id !== id) {
      this.resetCharacters();
      history.clear();
    }
    this.account = { id, username };
    saveAccount(this.account);
    this.needsSignIn = false;
    if (!this.sync) this.sync = new CloudSync(id, this.syncHost);
    this.sync.start();
    party.start(id);
    history.start();
    void this.checkAdmin();
  }

  /** Sign in with a login David made. Returns what went wrong, or '' when signed in. */
  async signIn(username: string, password: string): Promise<string> {
    const problem = usernameProblem(username) || passwordProblem(password);
    if (problem) return problem;
    try {
      const { data, error } = await db.auth.signInWithPassword({ email: usernameToEmail(username), password });
      if (error) return authErrorMessage(error.message);
      await this.signedIn(data.user.id, normalizeUsername(username));
      return '';
    } catch (e) {
      return authErrorMessage(e instanceof Error ? e.message : String(e));
    }
  }

  /** Sign out, removing this player's characters from the device. Asks first, warning if changes haven't been saved. */
  async signOut(): Promise<void> {
    // Undo is over once signed out, so the last history entry goes up with the rest.
    history.release();
    await Promise.all([history.flushNow(), this.adminSaver.flush()]);
    const go = () => void this.finishSignOut();
    const who = this.account ? ` as ${this.account.username}` : '';
    if (this.sync?.pending() || history.pending() || this.adminSaver.pending()) {
      this.confirm('Sign out now?', "Some changes haven't reached cloud save yet. Signing out now loses them.", 'Sign out anyway', go, true);
    } else this.confirm('Sign out?', `You'll need your password to sign in again${who}.`, 'Sign out', go);
  }

  private async finishSignOut(): Promise<void> {
    this.sync?.stop();
    this.sync = null;
    party.stop();
    this.inventory = 'mine';
    // Cleared first, so the sign-out event below isn't taken for a session that ended by itself.
    this.account = null;
    try {
      await db.auth.signOut({ scope: 'local' });
    } catch {
      // offline: the session is removed from this device below anyway
    }
    clearDevice();
    history.clear();
    this.resetAdmin();
    await portraits.clear();
    this.needsSignIn = true;
    this.edit = false;
    this.tab = 'actions';
    this.resetCharacters();
  }

  /** Back to just the example character, with no cloud bookkeeping. */
  private resetCharacters(): void {
    const ex = exampleCharacter();
    this.characters = [ex];
    this.currentId = ex.id;
    this.actorId = PC;
    this.undoSnapshot = null;
    this.dialog = null;
    this.hideToast();
    saveSyncState({ meta: {}, deletes: [] });
    this.persist();
  }

  /** Characters loaded from the cloud replace or join the ones here; others were deleted elsewhere. */
  private applyRemote(take: Character[], remove: string[]): void {
    const byId = new Map(take.map((c) => [c.id, c]));
    let list = this.characters.filter((c) => !remove.includes(c.id)).map((c) => byId.get(c.id) ?? c);
    for (const c of take) if (!list.some((x) => x.id === c.id)) list.push(c);
    if (!list.length) list = [exampleCharacter()];
    if (byId.has(this.currentId) || remove.includes(this.currentId)) {
      // Undo would put back the copy this device had, over the newer one.
      this.undoSnapshot = null;
      history.release();
      if (this.toast?.undo) this.hideToast();
    }
    this.characters = list;
    if (!list.some((c) => c.id === this.currentId)) {
      this.currentId = (list[0] as Character).id;
      this.actorId = PC;
      this.dialog = null;
    }
    this.persist();
  }

  /** A picture finished uploading: its Storage path replaces its data URL, in Undo's copy too. */
  private swapPortrait(id: string, from: string, to: string): void {
    const fix = (c: Character): Character => {
      const d = structuredClone(c);
      return swapPortrait(d, from, to).ok ? d : c;
    };
    this.characters = this.characters.map((c) => (c.id === id ? fix(c) : c));
    if (this.undoSnapshot?.id === id) this.undoSnapshot = fix(this.undoSnapshot);
    this.persist();
  }

  /* ---------- toast ---------- */

  showToast(message: string, undo: boolean): void {
    this.toast = { id: ++this.toastSeq, message, undo };
    this.startToastTimer();
  }

  hideToast(): void {
    clearTimeout(this.toastTimer);
    this.toast = null;
  }

  /** The pointer or keyboard focus is on the message: keep it up, then give it its full time again. */
  holdToast(held: boolean): void {
    this.toastHeld = held;
    this.startToastTimer();
  }

  private startToastTimer(): void {
    clearTimeout(this.toastTimer);
    if (!this.toast || this.toastHeld) return;
    this.toastTimer = setTimeout(() => this.hideToast(), this.toast.undo ? TOAST_MS.undo : TOAST_MS.plain);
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
    if (!this.characters.some((c) => c.id === id)) {
      // Admin mode: another player's character, loaded fresh from the cloud.
      if (this.adminMode && this.adminList.some((a) => a.id === id)) void this.openOther(id);
      return;
    }
    this.currentId = id;
    this.actorId = PC;
    this.undoSnapshot = null;
    history.release();
    this.hideToast();
    if (!this.foreign[id]) saveCurrentId(id);
  }

  /* ---------- admin and test mode (supabase/migrations/…_admin_and_test_mode.sql) ---------- */

  private async checkAdmin(): Promise<void> {
    const s = await adminStatus();
    this.isAdmin = s.admin;
    this.testMode = s.admin && s.testMode;
  }

  /** Signed out or the session ended: forget admin state and other players' characters. */
  private resetAdmin(): void {
    this.dropForeign();
    this.isAdmin = false;
    this.adminMode = false;
    this.testMode = false;
    this.adminList = [];
  }

  private dropForeign(): void {
    if (!Object.keys(this.foreign).length) return;
    const wasForeign = !!this.foreign[this.currentId];
    this.characters = this.characters.filter((c) => !this.foreign[c.id]);
    this.foreign = {};
    if (wasForeign) {
      const first = this.characters[0];
      if (first) this.selectCharacter(first.id);
    }
  }

  /** The Admin button: offer every player's characters in the list, or go back to only this player's. */
  async toggleAdmin(): Promise<void> {
    if (!this.isAdmin) return;
    if (this.adminMode) {
      await this.adminSaver.flush();
      if (this.adminSaver.pending()) return void this.showToast("A change to another player's character hasn't saved yet. Try again in a moment.", false);
      this.dropForeign();
      this.adminMode = false;
      return;
    }
    try {
      this.adminList = await allCharacters();
      this.adminMode = true;
      this.showToast("Admin: pick any player's character from the list.", false);
    } catch {
      this.showToast("Couldn't load the players' characters. Check your connection.", false);
    }
  }

  /** Open another player's character, fresh from the cloud. */
  async openOther(id: string): Promise<void> {
    const who = this.adminList.find((a) => a.id === id);
    if (!who) return;
    try {
      const c = await fetchCharacter(id);
      this.foreign = { ...this.foreign, [id]: who };
      const has = this.characters.some((x) => x.id === id);
      this.characters = has ? this.characters.map((x) => (x.id === id ? c : x)) : [...this.characters, c];
      this.selectCharacter(id);
    } catch {
      this.showToast(`Couldn't open ${who.name}. Check your connection.`, false);
    }
  }

  /** Test mode on or off. Kept on the server, so group inventory changes are marked too. */
  async toggleTestMode(): Promise<void> {
    if (!this.isAdmin || !this.account) return;
    const on = !this.testMode;
    if (!(await saveTestMode(this.account.id, on))) return void this.showToast("Couldn't change test mode. Check your connection.", false);
    this.testMode = on;
    this.showToast(on ? 'Test mode on: history from now on is marked test and shown only in test mode.' : 'Test mode off.', false);
  }

  /* ---------- combat card ---------- */

  setActor(id: string): void {
    this.actorId = id;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
  }

  openCoin(coin: CoinKey): void {
    if (coinView(this.current, this.actor.id, coin).state === 'none') return;
    this.dialog = { kind: 'menu', actorId: this.actor.id, coin };
  }

  takeOption(cmd: MenuCommand): void {
    this.closeDialog();
    switch (cmd.type) {
      case 'ability':
        if (this.tap(`ability:${cmd.id}`)) this.run((c) => useAbility(c, cmd.id), { actor: PC });
        break;
      case 'companionAction':
        this.run((c) => useCompanionAction(c, cmd.companionId, cmd.actionId), { actor: cmd.companionId });
        break;
      case 'cast':
        this.requestCast(cmd.spellId, true);
        break;
      case 'item':
        if (this.tap(`item:${cmd.id}`)) this.run((c) => useItem(c, cmd.id), { actor: PC });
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

  endConcentration(): void {
    this.run((c) => endConcentration(c));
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

  /** A tap on a death save pip: the nth pip marks n, or clears back to n − 1 if n is already marked. */
  markDeathSave(kind: 'success' | 'fail', n: number): void {
    const now = this.current.deathSaves[kind];
    this.run((c) => setDeathSaves(c, kind, now === n ? n - 1 : n));
  }

  addCondition(name: string): void {
    this.run((c) => addCondition(c, name));
  }

  removeCondition(name: string): void {
    this.run((c) => removeCondition(c, name));
  }

  /* ---------- Actions tab ---------- */

  useAbility(id: string): void {
    if (this.tap(`ability:${id}`)) this.run((c) => useAbility(c, id));
  }

  /** The star on a row: Favorites at the top of the Actions tab. */
  toggleFavorite(kind: FavKind, id: string): void {
    this.run((c) => toggleFavorite(c, kind, id));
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
    if (this.tap(`item:${id}`)) this.run((c) => useItem(c, id));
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

  /** A Cast tap: cast now, or open the slot dialog. A quick second tap is ignored. */
  requestCast(spellId: string, fromMenu: boolean): void {
    const s = this.current.spells.find((x) => x.id === spellId);
    if (!s || !this.tap(`cast:${spellId}`)) return;
    const plan = castPlan(this.current, s, fromMenu);
    if (plan.kind === 'now') this.castAt(spellId, plan.level, plan.cost);
    else this.dialog = { kind: 'cast', spellId };
  }

  /** A slot button in the cast dialog. */
  cast(spellId: string, level: CastLevel, cost: Cost): void {
    if (this.tap(`castAt:${spellId}`)) this.castAt(spellId, level, cost);
  }

  /** Cast at a level, asking first if there are warnings. */
  private castAt(spellId: string, level: CastLevel, cost: Cost): void {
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
    if (d.target.kind === 'groupItem') return this.saveGroupForm(d, d.target.id, values);
    const r = this.apply((c) => saveEdit(c, d.target, values));
    if (!r.ok) return r.error;
    this.closeDialog(d);
    return '';
  }

  deleteFromForm(d: Extract<Dialog, { kind: 'form' }>): void {
    this.closeDialog(d);
    const t = d.target;
    if (t.kind === 'groupItem') {
      // Shared, so there's no Undo: ask first.
      const id = t.id;
      const x = party.items.find((i) => i.id === id);
      if (id && x)
        this.confirm(`Delete ${x.name}?`, "It goes from the group inventory for everyone. This can't be undone.", 'Delete', () => void this.groupRemove(id), true);
      return;
    }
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
    this.sync?.changed(c.id);
    history.record(this.stamp(historyNote(c, 'Created this character.', newId(), new Date())), false);
    this.edit = true;
    this.tab = 'actions';
    this.openEdit({ kind: 'character' });
  }

  /** Delete the character on screen, after asking. There is no Undo for this. */
  deleteCharacter(): void {
    const c = this.current;
    if (this.foreign[c.id]) return void this.showToast("Admins can't delete another player's character.", false);
    const w = deleteCharacterWarning(c);
    this.confirm(w.title, w.message, w.confirmLabel, () => {
      const list = withoutCharacter(this.characters, c.id);
      const added = list.filter((x) => !this.characters.some((o) => o.id === x.id));
      this.characters = list;
      this.currentId = (list[0] as Character).id;
      this.actorId = PC;
      this.undoSnapshot = null;
      history.release();
      this.persist();
      this.sync?.deleted(c.id);
      for (const x of added) this.sync?.changed(x.id);
      this.showToast(`Deleted ${c.name}.`, false);
    }, true);
  }

  /* ---------- group inventory (shared with the party; see cloud/party.svelte.ts) ---------- */

  private groupToast(r: { ok: true } | { ok: false; error: string }, message: string): boolean {
    this.showToast(r.ok ? message : r.error, false);
    return r.ok;
  }

  /** Add or Spend on the group purse. Returns true when it changed (so the amount box can clear). */
  async groupCoins(kind: 'add' | 'spend', amount: number, type: CoinType): Promise<boolean> {
    const d = groupCoinDelta(party.party?.copper ?? 0, kind, amount, type);
    if (!d.ok) return this.groupToast(d, '');
    const r = await party.coins(d.delta);
    return this.groupToast(r, r.ok ? groupCoinMessage(kind, amount, type, r.value) : '');
  }

  async groupAdjust(id: string, delta: number): Promise<void> {
    const x = party.items.find((i) => i.id === id);
    if (!x) return;
    if (delta < 0 && x.qty === 0) {
      this.showToast(`No ${x.name} left.`, false);
      return;
    }
    const r = await party.adjust(id, delta);
    this.groupToast(r, r.ok ? `Group: ${x.name} ${r.value}.` : '');
  }

  /** Take one of a group item into this character's inventory. */
  async groupTake(id: string): Promise<void> {
    const r = await party.take(id, 1);
    if (!r.ok) return void this.showToast(r.error, false);
    this.run((c) => takeItem(c, r.value, 1), { undo: false });
  }

  /** The Give dialog: pick one of this character's items to hand to the group. */
  openGive(): void {
    const options = giveChoices(this.current);
    if (!options.length) return void this.showToast('Nothing to give: your inventory is empty.', false);
    this.dialog = {
      kind: 'choose',
      title: 'Give to the group',
      message: "Pick an item. One of it moves from your inventory to the group's.",
      options,
      onChoose: (id) => void this.groupGive(id),
    };
  }

  async groupGive(itemId: string): Promise<void> {
    const x = this.current.items.find((i) => i.id === itemId);
    if (!x) return;
    const characterId = this.current.id;
    const r = await party.add(groupCopyOf(x));
    if (!r.ok) return void this.showToast(r.error, false);
    // The group has it now; take it off the same character even if the player switched meanwhile.
    if (this.currentId === characterId) this.run((c) => giveItem(c, itemId), { undo: false });
  }

  openGroupEdit(id?: string, consumable = false): void {
    const x = id ? party.items.find((i) => i.id === id) : undefined;
    if (id && !x) return void this.showToast("That's gone.", false);
    this.dialog = { kind: 'form', target: { kind: 'groupItem', id, consumable }, form: groupItemForm(x, consumable) };
  }

  private saveGroupForm(d: Extract<Dialog, { kind: 'form' }>, id: string | undefined, values: FormValues): string {
    const read = readGroupItem(values);
    if (!read.ok) return read.error;
    if (party.status !== 'ready') return "The group inventory isn't loaded. Check your connection.";
    this.closeDialog(d);
    void (async () => {
      const r = id ? await party.update(id, read.fields) : await party.add(read.fields);
      this.groupToast(r, `${id ? 'Saved' : 'Added'} ${read.fields.name} ${id ? 'in' : 'to'} the group inventory.`);
    })();
    return '';
  }

  async groupRemove(id: string): Promise<void> {
    const x = party.items.find((i) => i.id === id);
    const r = await party.remove(id);
    this.groupToast(r, `Removed ${x?.name ?? 'it'} from the group inventory.`);
  }

  /* ---------- the old tracker ---------- */

  private markOld(state: 'done' | 'later'): void {
    this.oldSeen = { ...this.oldSeen, [this.current.id]: state };
    saveOldImport(this.oldSeen);
  }

  /** Came from the old tracker: open the import with its data on this device, or just say so when nothing differs. */
  arrivalImport(): void {
    this.fromOld = false;
    const found = this.oldFound;
    if (!found) return;
    if (oldImportPreview(this.current, found).length) {
      this.dialog = { kind: 'oldImport', data: found, from: 'device' };
      return;
    }
    this.markOld('done');
    this.showToast(`${this.current.name} already matches the old tracker.`, false);
  }

  /** The card's Not now: it stays on the Sheet tab. */
  oldLater(): void {
    this.markOld('later');
    this.showToast('You can bring it over later from the Sheet tab.', false);
  }

  openOldImport(): void {
    if (this.oldFound) this.dialog = { kind: 'oldImport', data: this.oldFound, from: 'device' };
    else this.showToast(`No old tracker data for ${this.current.name} on this device.`, false);
  }

  /** A backup file from the old tracker's Data page, for a device that doesn't have the old data. */
  async openOldBackup(file: File): Promise<void> {
    let json: unknown;
    try {
      json = JSON.parse(await file.text());
    } catch {
      return this.showToast("That file can't be read. Pick the .json backup from the old tracker's Data page.", false);
    }
    const b = backupStore(json);
    if (!b.ok) return this.showToast(b.error, false);
    const data = readOldData(this.current, b.store);
    if (!data) return this.showToast(`That backup has no data for ${this.current.name}${b.character ? ` (it's ${b.character}'s)` : ''}.`, false);
    this.dialog = { kind: 'oldImport', data, from: 'file' };
  }

  /** Bring the old data over: one change, one Undo. Never touches the shared group inventory. */
  bringOld(d: Extract<Dialog, { kind: 'oldImport' }>): void {
    this.closeDialog(d);
    if (this.run((c) => importOld(c, d.data))) this.markOld('done');
  }

  /* ---------- rests ---------- */

  /** Short rest opens its dialog (unless the table's short rests are used up); long rest asks first when it would end something. */
  rest(kind: RestKind): void {
    if (kind === 'short') {
      const blocked = shortRestView(this.current, { rolls: [], refills: [] }).blocked;
      if (blocked) this.showToast(blocked, false);
      else this.dialog = { kind: 'shortRest' };
      return;
    }
    const go = () => this.run(longRest);
    const w = restWarning(this.current, kind);
    if (w) this.confirm(w.title, w.message, 'Rest anyway', go);
    else go();
  }

  /** The short rest dialog's Rest button. */
  shortRest(d: Dialog, plan: ShortRestPlan): void {
    this.closeDialog(d);
    this.run((c) => shortRest(c, plan));
  }

  /* ---------- the how-to videos ---------- */

  /** The ? button and the Sheet open the list; the notice opens the highlights. Watching leaves the notice up. */
  openVideos(play?: string): void {
    this.dialog = play ? { kind: 'videos', play } : { kind: 'videos' };
  }

  /** The notice's ×: hidden until the next sign-in. The videos stay under the ? button. */
  closeTourNotice(): void {
    this.tourSeen = true;
    saveTourSeen();
    this.showToast('The videos are under ? at the top whenever you want them.', false);
  }

  /* ---------- levelling up ---------- */

  openLevelUp(): void {
    this.dialog = { kind: 'levelUp' };
  }

  /** Gain a level. Returns the problem to show in the wizard, or '' when done (and the wizard closes). */
  levelUp(d: Dialog, choice: LevelChoice): string {
    const r = this.apply((c) => levelUp(c, choice));
    if (!r.ok) return r.error;
    this.closeDialog(d);
    this.tab = 'sheet';
    return '';
  }

  /** Open the form a to-do item points at. */
  openTodo(t: TodoItem): void {
    if (t.form) this.openEdit({ kind: t.form });
  }

  doneTodo(id: string): void {
    this.run((c) => doneTodo(c, id));
  }
}

export const app = new AppState();
