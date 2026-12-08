<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { party } from '../lib/cloud/party.svelte';
  import { COIN_TYPES, groupView, parseAmount, type CoinType } from '../lib/rules';
  import Empty from './Empty.svelte';
  import GroupItemLine from './GroupItemLine.svelte';

  const v = $derived(groupView(party.items, party.party?.copper ?? 0, app.account?.username ?? ''));
  /** Changes need the server; offline the last copy is shown, read only. */
  const live = $derived(party.status === 'ready');

  let amount = $state<number | null>(null);
  let type = $state<CoinType>('gp');
  let box: HTMLInputElement | undefined = $state();

  async function coins(kind: 'add' | 'spend') {
    const n = parseAmount(amount);
    if (await app.groupCoins(kind, n, type)) amount = null;
    else if (!n) box?.focus();
  }
</script>

{#if !app.account}
  <Empty icon="bag" text="Sign in to see the group inventory." />
{:else if party.status === 'none'}
  <Empty icon="bag" text="You're not in a group yet." hint="The group inventory appears once you've been added to a group." />
{:else if !party.party}
  {#if party.status === 'loading' || party.status === 'idle'}
    <p class="meta">Loading the group inventory…</p>
  {:else}
    <Empty icon="bag" text="Couldn't load the group inventory." hint="It needs a connection. It will load when you're back online." />
  {/if}
{:else}
  {#if !live}
    <p class="note" role="status">
      {party.status === 'offline' ? 'Offline' : "Couldn't reach the group inventory"}: showing it as last seen. Changes need a connection.
    </p>
  {/if}

  <div class="sec">
    <h2>{party.party.name} purse</h2>
    <div class="purse">
      <div class="vit">
        {#each v.purse as p (p.key)}
          <div class="stat"><b>{p.value}</b><span>{p.label}</span></div>
        {/each}
      </div>
      <div class="change">
        <input
          bind:this={box}
          bind:value={amount}
          type="number"
          min="0"
          step="1"
          inputmode="numeric"
          placeholder="0"
          aria-label="Group coin amount"
          disabled={!live}
        />
        <select bind:value={type} aria-label="Group coin type" disabled={!live}>
          {#each COIN_TYPES as t (t.key)}<option value={t.key}>{t.name}</option>{/each}
        </select>
        <button class="btn sm pri hit" type="button" disabled={!live} onclick={() => coins('add')}>Add</button>
        <button class="btn sm hit" type="button" disabled={!live} onclick={() => coins('spend')}>Spend</button>
      </div>
    </div>
    <div class="meta note2">Shared by everyone in the group. Changes show up for the others straight away.</div>
  </div>

  <div class="give">
    <button class="btn hit" type="button" disabled={!live} onclick={() => app.openGive()}>Give an item to the group</button>
  </div>

  <div class="sec">
    <h2>
      Consumables
      {#if app.edit}
        <button class="btn sm hit" type="button" disabled={!live} onclick={() => app.openGroupEdit(undefined, true)}>Add consumable</button>
      {/if}
    </h2>
    <div class="rows">
      {#each v.consumables as x (x.id)}
        <GroupItemLine {x} {live} />
      {:else}
        <Empty icon="bag" text="No group consumables yet." />
      {/each}
    </div>
  </div>

  <div class="sec">
    <h2>
      Gear
      {#if app.edit}<button class="btn sm hit" type="button" disabled={!live} onclick={() => app.openGroupEdit()}>Add item</button>{/if}
    </h2>
    <div class="rows">
      {#each v.gear as x (x.id)}
        <GroupItemLine {x} {live} />
      {:else}
        <Empty icon="bag" text="No group gear yet." hint="Give an item from your inventory, or add one in edit mode." />
      {/each}
    </div>
  </div>
{/if}

<style>
  .note {
    margin: 0 0 10px;
    padding: 8px 10px;
    border: 1px solid var(--warn);
    border-radius: 8px;
    color: var(--ink);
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
  .note2 {
    margin-top: 6px;
  }
  .give {
    margin: 4px 0 14px;
  }
  .give .btn {
    min-height: 44px;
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
    .give .btn {
      width: 100%;
    }
  }
</style>
