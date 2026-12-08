<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import type { GroupRow } from '../lib/rules';
  import Row from './Row.svelte';

  /** A group inventory item: − and + for the shared count, Take to move one into this character's inventory. */
  let { x, live }: { x: GroupRow; live: boolean } = $props();
</script>

<Row desc={x.desc} dim={x.dim}>
  {#snippet summary()}
    <b>{x.name}</b>
    {#if x.costLabel}<span class="tag">{x.costLabel}</span>{/if}
  {/snippet}
  {#snippet actions()}
    <button class="btn sm hit" type="button" disabled={!live} aria-label="One fewer {x.name} in the group" onclick={() => app.groupAdjust(x.id, -1)}
      >−</button
    >
    <span class="qty">{x.qty}</span>
    <button class="btn sm hit" type="button" disabled={!live} aria-label="One more {x.name} in the group" onclick={() => app.groupAdjust(x.id, 1)}
      >+</button
    >
    <button class="btn pri sm hit main" type="button" disabled={!live || x.qty < 1} aria-label="Take one {x.name}" onclick={() => app.groupTake(x.id)}
      >Take</button
    >
    {#if app.edit}
      <button class="btn sm ghost hit" type="button" disabled={!live} aria-label="Edit {x.name}" onclick={() => app.openGroupEdit(x.id)}>Edit</button>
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
</style>
