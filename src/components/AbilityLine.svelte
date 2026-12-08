<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import type { AbilityRow } from '../lib/rules';
  import Row from './Row.svelte';
  import Star from './Star.svelte';

  /** An ability's row, the same on the Actions tab and under Favorites. */
  let { x }: { x: AbilityRow } = $props();
</script>

<Row desc={x.desc}>
  {#snippet summary()}
    <b>{x.name}</b>
    {#if x.detail}<span class="meta">{x.detail}</span>{/if}
    {#if x.resource}<span class="tag c">{x.resource}</span>{/if}
  {/snippet}
  {#snippet actions()}
    <Star on={x.fav} name={x.name} onclick={() => app.toggleFavorite('ability', x.id)} />
    <button class="btn pri sm hit main" type="button" aria-label="Use {x.name}" onclick={() => app.useAbility(x.id)}>Use</button>
    {#if app.edit}
      <button class="btn sm ghost hit" type="button" aria-label="Edit {x.name}" onclick={() => app.openEdit({ kind: 'ability', id: x.id })}>Edit</button>
    {/if}
  {/snippet}
</Row>
