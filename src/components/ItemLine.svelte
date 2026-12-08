<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import type { ItemRow } from '../lib/rules';
  import Row from './Row.svelte';
  import Star from './Star.svelte';

  /**
   * An item's row. On the Inventory tab it has − and + for the count; on the Actions tab (`quick`) it just
   * says how many are left, beside Use.
   */
  let { x, quick = false }: { x: ItemRow; quick?: boolean } = $props();
</script>

<Row desc={x.desc} dim={x.dim}>
  {#snippet summary()}
    <b>{x.name}</b>
    {#if x.costLabel}<span class="tag">{x.costLabel}</span>{/if}
    {#if x.worn}<span class="tag c">{x.worn}</span>{/if}
    {#if quick && x.left}<span class="meta left">{x.left}</span>{/if}
  {/snippet}
  {#snippet actions()}
    <Star on={x.fav} name={x.name} onclick={() => app.toggleFavorite('item', x.id)} />
    {#if !quick}
      <button class="btn sm hit" type="button" aria-label="One fewer {x.name}" onclick={() => app.adjustItemQty(x.id, -1)}>−</button>
      <span class="qty">{x.qty}</span>
      <button class="btn sm hit" type="button" aria-label="One more {x.name}" onclick={() => app.adjustItemQty(x.id, 1)}>+</button>
    {/if}
    {#if x.costLabel}
      <button class="btn pri sm hit main" type="button" disabled={!x.canUse} aria-label="Use {x.name}" onclick={() => app.useItem(x.id)}>Use</button>
    {:else}
      <button
        class="btn sm hit main"
        class:pri={!x.equipped}
        type="button"
        aria-label="{x.equipped ? 'Unequip' : 'Equip'} {x.name}"
        onclick={() => app.toggleEquip(x.id)}>{x.equipped ? 'Unequip' : 'Equip'}</button
      >
    {/if}
    {#if app.edit}
      <button class="btn sm ghost hit" type="button" aria-label="Edit {x.name}" onclick={() => app.openEdit({ kind: 'item', id: x.id })}>Edit</button>
    {/if}
  {/snippet}
</Row>

<style>
  .qty {
    font: 700 18px var(--disp);
    min-width: 28px;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }
  .left {
    font-variant-numeric: tabular-nums;
  }
</style>
