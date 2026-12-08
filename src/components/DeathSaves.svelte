<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { deathSaveView } from '../lib/rules';

  const v = $derived(deathSaveView(app.current));
  const KINDS = [
    { key: 'success', label: 'Successes', one: 'success' },
    { key: 'fail', label: 'Failures', one: 'failure' },
  ] as const;
</script>

<!-- At 0 hit points: three successes and three failures to mark from the player's d20 rolls. -->
{#if v.show}
  <div class="ds" role="group" aria-label="Death saves">
    <div class="row">
      <span class="t">Death saves</span>
      {#each KINDS as k (k.key)}
        <span class="set {k.key}">
          <span class="k">{k.label}</span>
          {#each [1, 2, 3] as n (n)}
            {@const on = v[k.key] >= n}
            <button
              type="button"
              class="dot"
              class:on
              aria-pressed={on}
              aria-label="Death save {k.one} {n} of 3"
              onclick={() => app.markDeathSave(k.key, n)}
            ></button>
          {/each}
        </span>
      {/each}
      {#if v.status}<b class="st" class:dead={v.status === 'Dead'}>{v.status}</b>{/if}
    </div>
    <p class="help">{v.help}</p>
  </div>
{/if}

<style>
  .ds {
    margin-top: 10px;
    border: 1px solid var(--bad);
    border-radius: 8px;
    padding: 8px 10px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    /* Enough room that the dots' 44px tap areas don't overlap, across or between lines. */
    gap: 20px 24px;
  }
  .t {
    font-weight: 700;
  }
  .set {
    display: inline-flex;
    align-items: center;
    gap: 20px;
  }
  .k {
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--ink-2);
    margin-right: -8px;
  }
  .dot {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    border: 2px solid var(--mute);
    background: transparent;
    padding: 0;
    cursor: pointer;
    position: relative;
  }
  /* 44px tap area: the 24px dot plus 10px all round (12px from inside its 2px border). */
  .dot::after {
    content: '';
    position: absolute;
    inset: -12px;
  }
  .success .dot.on {
    background: var(--good);
    border-color: var(--good);
  }
  .fail .dot.on {
    background: var(--bad);
    border-color: var(--bad);
  }
  .st {
    color: var(--good);
  }
  .st.dead {
    color: var(--bad);
  }
  .help {
    margin: 0;
    color: var(--ink-2);
    font-size: 14px;
    max-width: 65ch;
  }
  /* On a phone the header is a grid of its parts: run full width. */
  @media (max-width: 640px) {
    .ds {
      grid-column: 1 / -1;
      margin-top: 4px;
    }
  }
</style>
