<script lang="ts">
  import { untrack } from 'svelte';
  import { app, type Dialog } from '../lib/state/app.svelte';
  import { CLASS_OPTIONS, classFor, levelHpLine, levelUpPlan, levelUpSummary, type LevelChoice } from '../lib/rules';
  import Modal from './Modal.svelte';

  /** The level-up wizard: hit points, the class table's numbers, new features, then a review. Nothing changes until the last step. */
  let { d: live }: { d: Extract<Dialog, { kind: 'levelUp' }> } = $props();
  const d = untrack(() => live);

  const c = $derived(app.current);
  const found = untrack(() => classFor(app.current).cls?.id ?? '');
  let classId = $state(found);
  const result = $derived(classId ? levelUpPlan(c, classId) : levelUpPlan(c));
  const plan = $derived('error' in result ? null : result);

  let mode = $state<'average' | 'roll'>('average');
  let typedRoll = $state<number | null>(null);
  let bonus = $state<number | null>(untrack(() => (plan ? plan.hp.bonus : 0)));
  let values = $state<Record<string, number | null>>({});
  let error = $state('');

  // A different class means different numbers: start them again.
  let shownFor = '';
  $effect(() => {
    if (plan && shownFor !== plan.cls.id) {
      shownFor = plan.cls.id;
      values = Object.fromEntries(plan.rows.map((r) => [r.key, r.to]));
    }
  });

  const roll = $derived(plan ? (mode === 'average' ? plan.hp.average : typedRoll) : null);
  const hpLine = $derived(plan ? levelHpLine(c, plan, roll, bonus) : '');
  const hpOk = $derived(!!plan && plan.hp.die > 0 && hpLine.startsWith('+'));
  const choice = $derived<LevelChoice>({ classId: classId || undefined, roll: roll ?? 0, bonus: bonus ?? 0, values: { ...values } });

  type Step = 'hp' | 'numbers' | 'features' | 'review';
  const steps = $derived<Step[]>(
    plan ? (['hp', plan.rows.length ? 'numbers' : null, plan.features.length || plan.todo.length ? 'features' : null, 'review'].filter(Boolean) as Step[]) : [],
  );
  let at = $state(0);
  const step = $derived(steps[Math.min(at, steps.length - 1)]);
  const TITLES: Record<Step, string> = { hp: 'Hit points', numbers: 'From the class table', features: 'New features', review: 'Review' };

  function next() {
    error = '';
    if (step === 'hp' && !hpOk) return (error = hpLine);
    at = Math.min(at + 1, steps.length - 1);
  }

  function back() {
    error = '';
    if (at === 0) app.closeDialog(d);
    else at -= 1;
  }

  function finish() {
    error = app.levelUp(d, choice);
  }
</script>

<Modal title={plan ? `Level up to ${plan.to}` : 'Level up'} onclose={() => app.closeDialog(d)}>
  {#if !plan}
    <p>{'error' in result ? result.error : ''}</p>
    {#if !found && c.level < 20}
      <label class="fld">
        Class
        <select bind:value={classId}>
          <option value="">Pick your class</option>
          {#each CLASS_OPTIONS as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
        </select>
      </label>
    {/if}
    <div class="dbtn"><button class="btn" type="button" onclick={() => app.closeDialog(d)}>Close</button></div>
  {:else}
    <p class="meta">
      Step {at + 1} of {steps.length}: <b>{TITLES[step ?? 'hp']}</b>.
      {plan.cls.name}{plan.sub ? `, ${plan.sub.name}` : plan.subName ? `, ${plan.subName}` : ''}, level {plan.from} → {plan.to}.
    </p>

    {#if step === 'hp'}
      {#if !found}
        <label class="fld">
          Class
          <select bind:value={classId}>
            {#each CLASS_OPTIONS as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
          </select>
        </label>
      {/if}
      <fieldset>
        <legend>Your d{plan.hp.die} hit die</legend>
        <label class="ck">
          <input type="radio" name="hpmode" value="average" bind:group={mode} />
          <span>Take the fixed amount: {plan.hp.average}</span>
        </label>
        <label class="ck">
          <input type="radio" name="hpmode" value="roll" bind:group={mode} />
          <span>Roll it</span>
        </label>
        {#if mode === 'roll'}
          <label class="fld">
            Your d{plan.hp.die} roll
            <input type="number" inputmode="numeric" min="1" max={plan.hp.die} step="1" placeholder="1–{plan.hp.die}" bind:value={typedRoll} />
          </label>
        {/if}
      </fieldset>
      <label class="fld">
        Extra hit points per level
        <input type="number" inputmode="numeric" min="0" step="1" bind:value={bonus} />
        <small class="meta">{plan.hp.bonusFrom ? `From ${plan.hp.bonusFrom}.` : 'From a feat like Tough, if you have one.'}</small>
      </label>
      <p class="meta">Plus your Constitution modifier ({plan.hp.con >= 0 ? '+' : ''}{plan.hp.con}).</p>
      {#if hpOk}<p class="big"><b>{hpLine}</b></p>{/if}
    {:else if step === 'numbers'}
      <p class="meta">Suggested from the 2024 class table. Your own changes are kept; change any number before you level up.</p>
      <ul class="nums">
        {#each plan.rows as r (r.key)}
          <li>
            <label for="lv-{r.key}">{r.label}</label>
            <span class="from" aria-label="now {r.from}">{r.from} →</span>
            <input id="lv-{r.key}" type="number" inputmode="numeric" min="0" step="1" bind:value={values[r.key]} />
            {#if r.note}<small class="meta note">{r.note}</small>{/if}
          </li>
        {/each}
      </ul>
    {:else if step === 'features'}
      {#if plan.features.length}
        <ul class="feats">
          {#each plan.features as ft (ft.name)}
            <li><b>{ft.name}</b> <small class="meta">{ft.from}</small><br />{ft.desc}</li>
          {/each}
        </ul>
        {#if plan.actions.length}<p class="meta">Adds to your actions: {plan.actions.join(', ')}.</p>{/if}
      {:else}
        <p class="meta">No new features from the SRD tables at this level.</p>
      {/if}
      {#if plan.todo.length}
        <h4>Afterwards, on the Sheet</h4>
        <ul class="todo">
          {#each plan.todo as t (t.text)}<li>{t.text}</li>{/each}
        </ul>
      {/if}
    {:else}
      <ul class="sum">
        {#each levelUpSummary(c, plan, choice) as l (l)}<li>{l}</li>{/each}
      </ul>
      <p class="meta">Undo puts everything back.</p>
      <p class="meta credit">
        Class tables from the <a href="https://www.dndbeyond.com/srd" target="_blank" rel="noopener">System Reference Document 5.2.1</a> by
        Wizards of the Coast LLC, under <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noopener">CC BY 4.0</a>.
      </p>
    {/if}

    {#if error}<p class="err" role="alert">{error}</p>{/if}
    <div class="dbtn">
      <button class="btn" type="button" onclick={back}>{at === 0 ? 'Cancel' : 'Back'}</button>
      {#if step === 'review'}
        <button class="btn pri" type="button" onclick={finish}>Level up</button>
      {:else}
        <button class="btn pri" type="button" onclick={next}>Next</button>
      {/if}
    </div>
  {/if}
</Modal>

<style>
  fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  legend {
    font-weight: 700;
    margin-bottom: 4px;
  }
  .ck {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    cursor: pointer;
  }
  .ck input {
    width: 20px;
    height: 20px;
    flex: none;
    accent-color: var(--accent);
  }
  .fld {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 14px;
    color: var(--mute);
  }
  .fld input,
  .fld select,
  .nums input {
    background: var(--bg);
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 6px 8px;
    color: var(--ink);
    min-height: 44px;
    font-size: 16px;
  }
  .fld input {
    width: 110px;
  }
  .big {
    font-size: 18px;
  }
  h4 {
    margin: 4px 0 0;
    font-size: 13px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--ink-2);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .nums li {
    display: grid;
    grid-template-columns: 1fr auto 84px;
    align-items: center;
    gap: 4px 10px;
    background: var(--panel2);
    border-radius: 8px;
    padding: 4px 6px 4px 10px;
  }
  .nums input {
    width: 84px;
  }
  .from {
    color: var(--mute);
    font-variant-numeric: tabular-nums;
  }
  .note {
    grid-column: 1 / -1;
    padding-bottom: 4px;
  }
  .feats li {
    background: var(--panel2);
    border-radius: 8px;
    padding: 8px 10px;
  }
  .todo,
  .sum {
    padding-left: 20px;
    list-style: disc;
    gap: 3px;
  }
  .credit {
    font-size: 12px;
  }
  .credit a {
    color: inherit;
  }
  .err {
    color: var(--bad);
    font-weight: 700;
  }
</style>
