<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { resourcePools } from '../lib/rules';
  import Empty from './Empty.svelte';

  const pools = $derived(resourcePools(app.current));
</script>

<section class="strip" aria-label="Spell slots and resources">
  {#each pools as p (p.kind + p.key)}
    <div class="pool">
      <span class="label">{p.label}</span>
      {#if p.display === 'pips'}
        <span class="pips">
          {#each { length: p.max } as _, i (i)}
            {@const used = i >= p.left}
            <button
              type="button"
              class="pip"
              class:used
              aria-label="{p.unit}: {used ? 'restore one' : 'spend one'} ({p.left} of {p.max} left)"
              onclick={() => app.adjustPool(p.kind, p.key, used ? -1 : 1)}
            ></button>
          {/each}
        </span>
      {:else}
        <button class="btn sm hit" type="button" aria-label="{p.unit}: spend one" onclick={() => app.adjustPool(p.kind, p.key, 1)}>−</button>
        <b class="count">{p.left}/{p.max}</b>
        <button class="btn sm hit" type="button" aria-label="{p.unit}: restore one" onclick={() => app.adjustPool(p.kind, p.key, -1)}>+</button>
      {/if}
      {#if app.edit && p.kind === 'resource'}
        <button class="btn sm ghost hit" type="button" aria-label="Edit {p.label}" onclick={() => app.openEdit({ kind: 'resource', id: p.key })}
          >Edit</button
        >
      {/if}
    </div>
  {:else}
    <Empty text="No spell slots or resources yet." />
  {/each}
  {#if app.edit}
    <span class="sp"></span>
    <span class="add">
      <button class="btn sm ghost hit" type="button" onclick={() => app.openEdit({ kind: 'slots' })}>Spell slots</button>
      <button class="btn sm ghost hit" type="button" onclick={() => app.openEdit({ kind: 'resource' })}>Add resource</button>
    </span>
  {/if}
</section>

<style>
  .strip {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 10px 14px;
    display: flex;
    flex-wrap: wrap;
    gap: 10px 22px;
    align-items: center;
  }
  .pool {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .label {
    font-size: 14px;
    color: var(--mute);
  }
  .pips {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
  }
  .pip {
    width: 16px;
    height: 16px;
    transform: rotate(45deg);
    border: 2px solid var(--accent);
    background: var(--accent);
    padding: 0;
    cursor: pointer;
    border-radius: 2px;
    margin: 3px;
    position: relative;
  }
  /* A bigger, invisible hit area around each diamond. */
  .pip::after {
    content: '';
    position: absolute;
    inset: -7px;
  }
  .pip.used {
    background: transparent;
    border-color: var(--mute);
  }
  .sp {
    flex: 1;
  }
  .add {
    display: flex;
    gap: 8px;
  }
  .count {
    font: 700 18px var(--disp);
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 640px) {
    .strip {
      padding: 8px 10px;
      gap: 6px 14px;
    }
  }
</style>
