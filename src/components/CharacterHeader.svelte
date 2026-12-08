<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { conditionOptions, headerView, hpAmount, hpView, type HpChange } from '../lib/rules';
  import { PC } from '../lib/model/types';
  import DeathSaves from './DeathSaves.svelte';
  import Portrait from './Portrait.svelte';

  const c = $derived(app.current);
  const v = $derived(headerView(c));
  const hp = $derived(hpView(c));
  const options = $derived(conditionOptions(c));

  let amount = $state<number | null>(null);
  let box: HTMLInputElement | undefined = $state();

  function change(kind: HpChange) {
    const n = hpAmount(amount);
    if (app.changeHp(kind, n)) amount = null;
    else if (!n) box?.focus();
  }

  function pick(e: Event & { currentTarget: HTMLSelectElement }) {
    const name = e.currentTarget.value;
    e.currentTarget.value = '';
    if (name) app.addCondition(name);
  }
</script>

<!-- With no picture the portrait becomes a small avatar beside the name, and the stats run full width. -->
<section class="hero" class:noport={!c.portrait} aria-label={c.name}>
  <Portrait src={c.portrait} name={c.name} target={PC} kind="pc" />
  <div class="body">
    <div class="top">
      <div class="id">
        <h1>{c.name}</h1>
        <div class="sub">{v.subtitle}</div>
      </div>
      <div class="vit">
        {#each v.groups as g (g.label)}
          <div class="grp" role="group" aria-label={g.label}>
            {#each g.stats as s (s.label)}
              <div class="stat">
                <b>{s.value}</b><span aria-hidden="true">{s.label}</span><span class="visually-hidden">{s.full}</span>
              </div>
            {/each}
          </div>
        {/each}
      </div>
    </div>

    <div class="hp">
      <div class="bar hpbar" class:down={hp.band === 'down'} role="img" aria-label={hp.aria}>
        <i class={hp.band} style:width="{hp.percent}%"></i>
        <em
          ><b>{hp.cur}</b> / {hp.max} HP{#if hp.temp}<span class="tmp">{' ' + hp.temp}</span>{/if}{#if hp.status}<span class="st"
              >{' · ' + hp.status}</span
            >{/if}</em
        >
      </div>
      <input
        bind:this={box}
        bind:value={amount}
        type="number"
        min="0"
        inputmode="numeric"
        placeholder="0"
        aria-label="Hit point amount"
      />
      <button class="btn sm hit" type="button" onclick={() => change('damage')}>Damage</button>
      <button class="btn sm hit" type="button" onclick={() => change('heal')}>Heal</button>
      <button class="btn sm hit" type="button" onclick={() => change('temp')}>Temp</button>
    </div>

    <DeathSaves />

    <div class="chips">
      {#each c.conditions as n (n)}
        <button class="chip on hit" type="button" aria-label="Remove {n}" title="Remove" onclick={() => app.removeCondition(n)}
          >{n} ×</button
        >
      {/each}
      {#if options.length}
        <select class="chip add" aria-label="Add condition" onchange={pick}>
          <option value="">+ Condition</option>
          {#each options as n (n)}<option>{n}</option>{/each}
        </select>
      {/if}
    </div>
  </div>
</section>

<style>
  .hero {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 14px;
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 16px;
  }
  /* A picture fills the height of the name, stats and hit points beside it, rather than setting it. */
  .hero :global(.port) {
    width: 132px;
    height: auto;
    min-height: 164px;
    align-self: stretch;
    border-radius: 12px;
    font-size: 56px;
  }
  /* No picture: a small avatar with the first letter. */
  .noport :global(.port) {
    width: 72px;
    height: 72px;
    min-height: 0;
    align-self: start;
    font-size: 36px;
  }
  .body {
    min-width: 0;
  }
  /* Name on the left, stats on the right when there's room; the stats wrap beneath when there isn't. */
  .top {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-end;
    gap: 10px 24px;
  }
  .id {
    flex: 1 1 260px;
    min-width: 0;
  }
  h1 {
    font: 700 40px/1 var(--disp);
    margin: 0;
    letter-spacing: -0.01em;
    text-wrap: balance;
  }
  .sub {
    color: var(--mute);
    margin-top: 4px;
  }
  /* Two groups of stats, side by side with a rule between them. */
  .vit {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 0;
  }
  .grp {
    display: flex;
    gap: 18px;
  }
  .grp + .grp {
    border-left: 1px solid var(--line);
    margin-left: 18px;
    padding-left: 18px;
  }
  .stat {
    position: relative;
  }
  .hp {
    margin-top: 10px;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  /* Current hit points in large type; the bar a little taller than the others. */
  .hpbar {
    flex: 1 1 180px;
    min-width: 140px;
    height: 30px;
    border-radius: 15px;
  }
  .hpbar em {
    padding: 0 10px;
    line-height: 24px;
    font-size: 15px;
  }
  .hpbar em b {
    font-size: 20px;
    vertical-align: -1px;
  }
  .hpbar .tmp {
    color: var(--accent);
  }
  input {
    width: 64px;
    background: var(--bg);
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 5px 6px;
    text-align: center;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 10px;
    align-items: center;
  }
  .chip.on {
    background: var(--bad);
    border-color: var(--bad);
    color: var(--bg);
    font-weight: 700;
    cursor: pointer;
  }
  .chip.add {
    background: var(--panel);
    padding: 3px 10px;
    min-height: 32px;
    cursor: pointer;
  }

  /* Phone: a picture on the left filling the height of the name and stats, the stats in two rows
     beside it; with no picture, a small avatar beside the name and the stats full width. The hit
     point bar runs full width with its controls on one row beneath. */
  @media (max-width: 640px) {
    .hero {
      grid-template-columns: 104px 1fr;
      gap: 6px 12px;
      padding: 12px;
      align-items: start;
    }
    .noport {
      grid-template-columns: 56px 1fr;
    }
    .body,
    .top {
      display: contents;
    }
    .hero :global(.port) {
      width: 104px;
      min-height: 0;
      grid-row: 1 / span 2;
      font-size: 44px;
    }
    .noport :global(.port) {
      width: 56px;
      height: 56px;
      grid-row: 1;
      align-self: center;
      border-radius: 10px;
      font-size: 28px;
    }
    .id {
      grid-column: 2;
      align-self: center;
    }
    h1 {
      font-size: 26px;
    }
    .sub {
      margin-top: 2px;
      font-size: 14px;
      line-height: 1.25;
    }
    .vit {
      grid-column: 2;
      flex-direction: column;
      gap: 6px;
    }
    .noport .vit {
      grid-column: 1 / -1;
      margin-top: 4px;
    }
    /* Each group a row of three equal columns, so the two rows line up. */
    .grp {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }
    .grp + .grp {
      border-left: 0;
      margin-left: 0;
      padding-left: 0;
    }
    .stat {
      min-width: 0;
    }
    .stat b {
      font-size: 19px;
    }
    .stat span {
      letter-spacing: 0.04em;
    }
    /* Full width there's room for each label beside its number, which keeps the card short. */
    .noport .stat {
      flex-direction: row;
      align-items: baseline;
      gap: 5px;
    }
    /* Without spellcasting there's one group of four: two rows of two beside a picture, or one row of
       four full width, each number above its label. */
    .grp:only-child {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .noport .grp:only-child {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    .noport .grp:only-child .stat {
      flex-direction: column;
      gap: 0;
    }
    .hp,
    .chips {
      grid-column: 1 / -1;
    }
    .hp {
      margin-top: 8px;
    }
    .hpbar {
      flex: 1 1 100%;
    }
    input {
      flex: 1 1 56px;
      width: auto;
      min-width: 56px;
    }
    .hp .btn {
      flex: 1 1 auto;
      padding: 6px 8px;
      font-size: 16px;
      min-height: 44px;
    }
    .chips {
      margin-top: 4px;
    }
    .chip.add {
      min-height: 44px;
    }
  }
  /* The narrowest phones: a slimmer picture, so the longest stat label still fits. */
  @media (max-width: 350px) {
    .hero:not(.noport) {
      grid-template-columns: 88px 1fr;
    }
    .hero:not(.noport) :global(.port) {
      width: 88px;
    }
  }
</style>
