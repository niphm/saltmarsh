<script lang="ts">
  import { untrack } from 'svelte';
  import { app, type Dialog } from '../lib/state/app.svelte';
  import { hitDieProblem, shortRestView, type ShortRestPlan } from '../lib/rules';
  import Modal from './Modal.svelte';

  let { d: live }: { d: Extract<Dialog, { kind: 'shortRest' }> } = $props();
  // Keyed to one dialog: keep this dialog's own object (props are live).
  const d = untrack(() => live);

  let rolls = $state<number[]>([]);
  let refills = $state<string[]>([]);
  let roll = $state<number | null>(null);
  let error = $state('');
  const plan: ShortRestPlan = $derived({ rolls: [...rolls], refills: [...refills] });
  const v = $derived(shortRestView(app.current, plan));
  const typed = () => (roll === null || roll === undefined || Number.isNaN(roll) ? null : roll);

  /** Add the typed roll as a spent hit die. */
  function spend(e?: SubmitEvent) {
    e?.preventDefault();
    error = hitDieProblem(app.current, plan, typed());
    if (error) return false;
    rolls = [...rolls, typed() as number];
    roll = null;
    return true;
  }

  function toggle(id: string, on: boolean) {
    refills = on ? [...refills, id] : refills.filter((x) => x !== id);
  }

  // A roll typed but not yet added still counts when Rest is pressed.
  function rest() {
    if (typed() !== null && !spend()) return;
    app.shortRest(d, { rolls: [...rolls], refills: [...refills] });
  }
</script>

<Modal title="Short rest" onclose={() => app.closeDialog(d)}>
  {#if v.warning}<p class="warn">{v.warning}</p>{/if}

  <section aria-labelledby="sr-hd">
    <h4 id="sr-hd">Hit dice</h4>
    <p class="meta">{v.diceLeft} of {v.diceMax} d{v.die} left. Each heals what you roll plus your Constitution modifier ({v.con}).</p>
    <p class="hpl"><b>{v.hpLine}</b></p>
    {#if v.rolls.length}
      <ul class="rolls">
        {#each v.rolls as r, i (i)}
          <li>
            {r.label}
            <button
              class="btn sm ghost hit"
              type="button"
              aria-label="Take back the roll of {r.roll}"
              onclick={() => (rolls = rolls.filter((_, j) => j !== i))}>×</button
            >
          </li>
        {/each}
      </ul>
    {/if}
    {#if v.canSpend}
      <form class="spend" novalidate onsubmit={spend}>
        <label>
          Your d{v.die} roll
          <input type="number" inputmode="numeric" min="1" max={v.die} step="1" placeholder="1–{v.die}" bind:value={roll} />
        </label>
        <button class="btn" type="submit">Spend a hit die</button>
      </form>
    {:else}
      <p class="meta">{v.spendHint}</p>
    {/if}
    {#if error}<p class="err" role="alert">{error}</p>{/if}
  </section>

  {#if v.refills.length}
    <section aria-labelledby="sr-opt">
      <h4 id="sr-opt">Options</h4>
      {#each v.refills as o (o.id)}
        <label class="ck">
          <input type="checkbox" checked={refills.includes(o.id)} onchange={(e) => toggle(o.id, e.currentTarget.checked)} />
          <span>{o.label}<small class="meta">{o.detail}</small></span>
        </label>
      {/each}
    </section>
  {/if}

  {#if v.automatic.length}
    <section aria-labelledby="sr-back">
      <h4 id="sr-back">Comes back</h4>
      <ul class="back">
        {#each v.automatic as a (a)}<li>{a}</li>{/each}
      </ul>
    </section>
  {/if}

  <p class="meta">{v.restsNote}</p>
  <div class="dbtn">
    <button class="btn" type="button" onclick={() => app.closeDialog(d)}>Cancel</button>
    <button class="btn pri" type="button" onclick={rest}>Rest</button>
  </div>
</Modal>

<style>
  section {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  h4 {
    margin: 0;
    font-size: 13px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--ink-2);
  }
  .warn {
    color: var(--warn);
    font-weight: 700;
  }
  .hpl {
    font-size: 18px;
  }
  .rolls,
  .back {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .rolls li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    background: var(--panel2);
    border-radius: 6px;
    padding: 2px 4px 2px 10px;
  }
  .back li::before {
    content: '+ ';
    color: var(--good);
    font-weight: 700;
  }
  .spend {
    display: flex;
    align-items: flex-end;
    gap: 8px;
    flex-wrap: wrap;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 14px;
    color: var(--mute);
  }
  input[type='number'] {
    background: var(--bg);
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 6px 8px;
    color: var(--ink);
    width: 110px;
    min-height: 44px;
    font-size: 16px;
  }
  .spend .btn {
    min-height: 44px;
  }
  .ck {
    flex-direction: row;
    align-items: flex-start;
    gap: 10px;
    color: var(--ink);
    font-size: 16px;
    min-height: 44px;
    cursor: pointer;
    padding-top: 10px;
  }
  .ck input {
    width: 20px;
    height: 20px;
    flex: none;
    accent-color: var(--accent);
  }
  .ck small {
    display: block;
    font-size: 13px;
  }
  .err {
    color: var(--bad);
    font-weight: 700;
  }
</style>
