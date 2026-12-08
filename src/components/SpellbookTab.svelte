<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { concentrationView, spellbookView } from '../lib/rules';
  import Empty from './Empty.svelte';
  import SpellLine from './SpellLine.svelte';

  const v = $derived(spellbookView(app.current));
  const conc = $derived(concentrationView(app.current));
</script>

<div class="sec">
  <h2>
    {v.heading}
    {#if app.edit}<button class="btn sm hit" type="button" onclick={() => app.openEdit({ kind: 'spell' })}>Add spell</button>{/if}
  </h2>
  <!-- What you're concentrating on, or a placeholder saying you aren't, for characters with concentration spells. -->
  {#if conc.show}
    {#if conc.on}
      <div class="conc">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5" /><circle cx="12" cy="12" r="2.5" /></svg>
        <span>{conc.text}</span>
        <button class="btn sm hit" type="button" onclick={() => app.endConcentration()}>End</button>
      </div>
    {:else}
      <Empty icon="focus" text={conc.text} />
    {/if}
  {/if}
</div>

{#each v.groups as g (g.level)}
  <div class="sec">
    <h2>{g.title}</h2>
    <div class="rows">
      {#each g.rows as s (s.id)}
        <SpellLine {s} />
      {/each}
    </div>
  </div>
{:else}
  <Empty icon="spell" text="No spells yet." hint={app.edit ? '' : 'Add them in edit mode.'} />
{/each}

<style>
  .conc {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 8px 6px 12px;
    border: 1px solid var(--accent);
    border-radius: 8px;
    background: var(--panel);
    line-height: 1.3;
  }
  .conc span {
    flex: 1;
    min-width: 0;
  }
  svg {
    width: 20px;
    height: 20px;
    flex: none;
    fill: none;
    stroke: var(--accent);
    stroke-width: 1.6;
  }
</style>
