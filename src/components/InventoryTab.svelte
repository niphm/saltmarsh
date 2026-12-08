<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { COIN_TYPES, inventoryView, parseAmount, purseView, type CoinType } from '../lib/rules';
  import Empty from './Empty.svelte';
  import GroupInventory from './GroupInventory.svelte';
  import ItemLine from './ItemLine.svelte';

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

<!-- Mine: this character's things. Group: the party's shared inventory. -->
<div class="seg which" role="group" aria-label="Whose inventory">
  <button type="button" class="hit" aria-pressed={app.inventory === 'mine'} onclick={() => (app.inventory = 'mine')}>Mine</button>
  <button type="button" class="hit" aria-pressed={app.inventory === 'group'} onclick={() => (app.inventory = 'group')}>Group</button>
</div>

{#if app.inventory === 'group'}
  <GroupInventory />
{:else}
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
    <div class="meta note">The purse converts by itself: 10 copper to a silver, 10 silver to a gold. Platinum and electrum become gold and silver.</div>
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
        <ItemLine {x} />
      {:else}
        <Empty icon="bag" text="No consumables yet." />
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
        <ItemLine {x} />
      {:else}
        <Empty icon="bag" text="No gear yet." />
      {/each}
    </div>
  </div>
{/if}

<style>
  /* Two equal halves: across the screen on phones, a compact pair on wider screens. */
  .which {
    display: grid;
    grid-template-columns: 1fr 1fr;
    width: 100%;
    max-width: 280px;
    margin-bottom: 12px;
  }
  .which button {
    min-height: 36px;
    font-size: 16px;
  }
  @media (max-width: 640px) {
    .which {
      max-width: none;
    }
  }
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
