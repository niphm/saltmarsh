<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { COIN_TYPES, inventoryView, parseAmount, purseView, type CoinType, type ItemRow } from '../lib/rules';
  import Row from './Row.svelte';

  const purse = $derived(purseView(app.current));
  const v = $derived(inventoryView(app.current));

  let amount = $state<number | null>(null);
  let type = $state<CoinType>('gp');
  let box: HTMLInputElement | undefined = $state();

  function coins(kind: 'add' | 'spend') {
    const n = parseAmount(amount);
    if (app.changeCoins(kind, n, type)) amount = null;
    else if (!n) box?.focus();
  }
</script>

{#snippet itemRow(x: ItemRow)}
  <Row desc={x.desc} dim={x.dim}>
    {#snippet summary()}
      <b>{x.name}</b>
      {#if x.costLabel}<span class="tag">{x.costLabel}</span>{/if}
      {#if x.worn}<span class="tag c">{x.worn}</span>{/if}
    {/snippet}
    {#snippet actions()}
      <button class="btn sm hit" type="button" aria-label="One fewer {x.name}" onclick={() => app.adjustItemQty(x.id, -1)}>−</button>
      <span class="qty" aria-label="{x.qty} {x.name}">{x.qty}</span>
      <button class="btn sm hit" type="button" aria-label="One more {x.name}" onclick={() => app.adjustItemQty(x.id, 1)}>+</button>
      {#if x.costLabel}
        <button class="btn pri sm hit" type="button" disabled={!x.canUse} aria-label="Use {x.name}" onclick={() => app.useItem(x.id)}>Use</button>
      {:else}
        <button
          class="btn sm hit"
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
{/snippet}

<div class="sec">
  <h2>Coin</h2>
  <div class="purse">
    <div class="vit">
      {#each purse as p (p.key)}
        <div class="stat"><b>{p.value}</b><span>{p.label}</span></div>
      {/each}
    </div>
    <div class="change">
      <input bind:this={box} bind:value={amount} type="number" min="0" step="1" inputmode="numeric" placeholder="0" aria-label="Coin amount" />
      <select bind:value={type} aria-label="Coin type">
        {#each COIN_TYPES as t (t.key)}<option value={t.key}>{t.name}</option>{/each}
      </select>
      <button class="btn sm pri hit" type="button" onclick={() => coins('add')}>Add</button>
      <button class="btn sm hit" type="button" onclick={() => coins('spend')}>Spend</button>
    </div>
  </div>
  <div class="meta note">The purse converts by itself: 10 copper to a silver, 10 silver to a gold.</div>
</div>

<div class="sec">
  <h2>
    Consumables
    {#if app.edit}
      <button class="btn sm hit" type="button" onclick={() => app.openEdit({ kind: 'item', consumable: true })}>Add consumable</button>
    {/if}
  </h2>
  <div class="rows">
    {#each v.consumables as x (x.id)}
      {@render itemRow(x)}
    {:else}
      <div class="empty">No consumables.</div>
    {/each}
  </div>
</div>

<div class="sec">
  <h2>
    Gear
    {#if app.edit}<button class="btn sm hit" type="button" onclick={() => app.openEdit({ kind: 'item' })}>Add item</button>{/if}
  </h2>
  <div class="rows">
    {#each v.gear as x (x.id)}
      {@render itemRow(x)}
    {:else}
      <div class="empty">No gear.</div>
    {/each}
  </div>
</div>

<style>
  .purse {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 18px;
    align-items: flex-end;
  }
  .vit {
    display: flex;
    gap: 8px 18px;
  }
  .change {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }
  input,
  select {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 5px 6px;
    min-height: 34px;
  }
  input {
    width: 80px;
    text-align: center;
  }
  .note {
    margin-top: 6px;
  }
  .qty {
    font: 700 18px var(--disp);
    min-width: 28px;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 640px) {
    .change {
      flex: 1 1 100%;
    }
    input {
      flex: 1 1 64px;
    }
    .change .btn {
      flex: 1 1 auto;
      padding: 6px 8px;
      font-size: 16px;
    }
  }
</style>
