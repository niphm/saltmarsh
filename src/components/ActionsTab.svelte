<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { abilityGroups, favoritesView, quickItems } from '../lib/rules';
  import AbilityLine from './AbilityLine.svelte';
  import Empty from './Empty.svelte';
  import ItemLine from './ItemLine.svelte';
  import SpellLine from './SpellLine.svelte';

  const groups = $derived(abilityGroups(app.current));
  const fav = $derived(favoritesView(app.current));
  const quick = $derived(quickItems(app.current));
</script>

<!-- Shortcuts first: what the player starred, then their consumables. Both use the same records as their own tabs. -->
{#if !fav.empty}
  <div class="sec">
    <h2>Favorites</h2>
    <div class="rows">
      {#each fav.abilities as x (x.id)}<AbilityLine {x} />{/each}
      {#each fav.spells as s (s.id)}<SpellLine {s} showLevel />{/each}
      {#each fav.items as x (x.id)}<ItemLine {x} quick />{/each}
    </div>
  </div>
{/if}

{#if quick.length}
  <div class="sec">
    <h2>Consumables</h2>
    <div class="rows">
      {#each quick as x (x.id)}<ItemLine {x} quick />{/each}
    </div>
  </div>
{/if}

{#each groups as g (g.cost)}
  <div class="sec">
    <h2>
      {g.title}
      {#if app.edit && g.cost === 'action'}
        <button class="btn sm hit" type="button" onclick={() => app.openEdit({ kind: 'ability' })}>Add ability</button>
      {/if}
    </h2>
    <div class="rows">
      {#each g.rows as x (x.id)}
        <AbilityLine {x} />
      {:else}
        <Empty icon={g.cost === 'reaction' ? 'bolt' : 'list'} text={g.empty} />
      {/each}
    </div>
    {#if g.universal.length}
      <div class="common" role="group" aria-labelledby="anyone-can-{g.cost}">
        <span class="meta" id="anyone-can-{g.cost}">Anyone can:</span>
        {#each g.universal as u (u.name)}
          <button class="btn sm hit" type="button" title={u.help} onclick={() => app.useUniversal(u.name)}>{u.name}</button>
        {/each}
      </div>
    {/if}
  </div>
{/each}

<style>
  .common {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    margin-top: 8px;
  }
  /* Room between wrapped rows for the enlarged tap areas. */
  @media (max-width: 640px) {
    .common {
      gap: 10px 6px;
    }
  }
</style>
