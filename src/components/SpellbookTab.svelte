<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { spellbookView } from '../lib/rules';
  import SpellLine from './SpellLine.svelte';

  const v = $derived(spellbookView(app.current));
</script>

<div class="sec">
  <h2>
    {v.heading}
    {#if app.edit}<button class="btn sm hit" type="button" onclick={() => app.openEdit({ kind: 'spell' })}>Add spell</button>{/if}
  </h2>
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
  <div class="empty">The spellbook is empty.</div>
{/each}
