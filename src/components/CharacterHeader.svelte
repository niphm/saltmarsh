<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { conditionOptions, headerView, hpAmount, hpView, type HpChange } from '../lib/rules';
  import { PC } from '../lib/model/types';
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

<section class="hero" aria-label={c.name}>
  <Portrait src={c.portrait} name={c.name} target={PC} kind="pc" />
  <div class="body">
    <h1>{c.name}</h1>
    <div class="sub">{v.subtitle}</div>
    <div class="vit">
      {#each v.stats as s (s.label)}
        <div class="stat">
          <b>{s.value}</b><span aria-hidden="true">{s.label}</span><span class="visually-hidden">{s.full}</span>
        </div>
      {/each}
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
  .hero :global(.port) {
    width: 176px;
    height: auto;
    min-height: 235px;
    align-self: stretch;
    border-radius: 14px;
    font-size: 72px;
  }
  .body {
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
    margin: 2px 0 10px;
  }
  .vit {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 18px;
    align-items: flex-end;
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

  /* Phone: portrait on the left filling the height of the name and stats; stats in three columns;
     hit point bar full width with its controls on one row beneath. */
  @media (max-width: 640px) {
    .hero {
      grid-template-columns: 112px 1fr;
      gap: 4px 12px;
      padding: 12px;
      align-items: start;
    }
    .body {
      display: contents;
    }
    .hero :global(.port) {
      width: 112px;
      min-height: 150px;
      grid-row: 1 / span 3;
      font-size: 48px;
    }
    h1 {
      font-size: 26px;
      grid-column: 2;
      align-self: end;
    }
    .sub {
      grid-column: 2;
      margin: 0;
      font-size: 14px;
      line-height: 1.25;
    }
    .vit {
      grid-column: 2;
      display: grid;
      grid-template-columns: repeat(3, auto);
      justify-content: start;
      gap: 6px 12px;
      margin-top: 4px;
    }
    .stat {
      min-width: 0;
    }
    .stat b {
      font-size: 19px;
    }
    .stat span {
      font-size: 10px;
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
</style>
