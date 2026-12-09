<script lang="ts" module>
  /** This character or the group: kept while switching tabs, as the Inventory tab's choice is. */
  let which = $state<'mine' | 'group'>('mine');
</script>

<script lang="ts">
  import { untrack } from 'svelte';
  import { app } from '../lib/state/app.svelte';
  import { history, historyKey } from '../lib/cloud/history.svelte';
  import { party } from '../lib/cloud/party.svelte';
  import { HISTORY_FILTERS, historyView, type HistoryArea } from '../lib/rules';
  import Empty from './Empty.svelte';

  /** History: what changed on this character, or in the group inventory, newest first, a day at a time.
      Read only. A day runs until 4 am, so a session past midnight stays together. */
  let filter = $state<HistoryArea | 'all'>('all');
  let query = $state('');

  const c = $derived(app.current);
  const signedIn = $derived(!!app.account && !app.needsSignIn);
  const test = $derived(app.testMode);
  const list = $derived(history.list(historyKey(which === 'group' ? null : c.id, test)));
  const entries = $derived(which === 'group' ? list.entries : [...history.queue.filter((e) => e.characterId === c.id), ...list.entries]);
  const v = $derived(historyView(entries, which === 'group' ? 'all' : filter, query, { me: app.account?.username ?? '', test }));
  const partyId = $derived(party.party?.id ?? '');

  // Load this character's history when the tab opens or the character changes.
  $effect(() => {
    const id = c.id;
    const t = test;
    if (which === 'mine' && signedIn) untrack(() => void history.loadCharacter(id, t));
  });
  // The group's: again whenever the group inventory changes (another player's change arrives live).
  $effect(() => {
    void party.items;
    void party.party?.copper;
    const pid = partyId;
    const t = test;
    if (which === 'group' && signedIn && pid) untrack(() => void history.loadParty(pid, t));
  });

  const more = () => (which === 'group' ? void history.loadParty(partyId, test, true) : void history.loadCharacter(c.id, test, true));

  const emptyText = $derived(
    v.empty ||
      (which === 'group'
        ? party.status === 'none'
          ? "You're not in a party, so there's no group inventory."
          : 'No group inventory changes yet.'
        : `No changes to ${c.name} yet.`),
  );
  const emptyHint = $derived(
    v.empty || which === 'group' ? '' : 'Everything that changes from now on shows here, a day at a time. Undone changes are left out.',
  );
</script>

<div class="seg which" role="group" aria-label="Whose history">
  <button type="button" class="hit" aria-pressed={which === 'mine'} onclick={() => (which = 'mine')}>{c.name || 'Mine'}</button>
  <button type="button" class="hit" aria-pressed={which === 'group'} onclick={() => (which = 'group')}>Group inventory</button>
</div>

<div class="top">
  <input type="search" bind:value={query} placeholder="Search the history" aria-label="Search the history" />
  {#if which === 'mine'}
    <select bind:value={filter} aria-label="Show">
      {#each HISTORY_FILTERS as f (f.id)}<option value={f.id}>{f.label}</option>{/each}
    </select>
  {/if}
</div>

{#if list.status === 'offline'}
  <p class="meta note" role="status">Offline. Showing what this device has; older history loads when you're back online.</p>
{:else if list.status === 'error'}
  <p class="meta note" role="status">Couldn't load the history from cloud save. Showing what this device has.</p>
{:else if !signedIn}
  <p class="meta note">Sign in to see history saved from your other devices.</p>
{/if}

<div class="sec">
  <h2>{v.count}</h2>
  {#each v.days as d, i (d.key)}
    <details class="day" open={i === 0}>
      <summary>
        <b>{d.today ? `Today · ${d.heading}` : d.heading}</b>
        <span class="meta">{d.meta}</span>
      </summary>
      <ol class="rows">
        {#each d.rows as r (r.id)}
          <li class="row">
            {#if r.lines.length}
              <details>
                <summary>{@render line(r)}</summary>
                <ul class="lines">
                  {#each r.lines as l, j (j)}<li>{l}</li>{/each}
                </ul>
              </details>
            {:else}
              <div class="plain">{@render line(r)}</div>
            {/if}
          </li>
        {/each}
      </ol>
    </details>
  {:else}
    {#if list.status === 'loading'}
      <p class="meta">Loading…</p>
    {:else}
      <Empty icon="scroll" text={emptyText} hint={emptyHint} />
    {/if}
  {/each}
  {#if list.more}
    <button class="btn hit older" type="button" disabled={list.status === 'loading'} onclick={more}>Show older</button>
  {/if}
</div>

{#snippet line(r: { time: string; area: string; summary: string; by: string; test: boolean })}
  <span class="when">{r.time}</span>
  <span class="what">
    {r.summary}
    {#if r.test}<span class="tag test">Test</span>{/if}
    {#if r.area}<span class="tag">{r.area}</span>{/if}
    {#if r.by}<span class="meta">by {r.by}</span>{/if}
  </span>
{/snippet}

<style>
  /* Two equal halves, as on the Inventory tab. */
  .which {
    display: grid;
    grid-template-columns: 1fr 1fr;
    width: 100%;
    max-width: 360px;
    margin-bottom: 12px;
  }
  .which button {
    min-height: 36px;
    font-size: 16px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  @media (max-width: 640px) {
    .which {
      max-width: none;
    }
  }
  .top {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-bottom: 12px;
  }
  input,
  select {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 5px 10px;
    min-height: 36px;
  }
  input {
    flex: 1 1 auto;
    min-width: 0;
    max-width: 360px;
  }
  select {
    flex: none;
    max-width: 48%;
  }
  .note {
    margin: 0 0 12px;
  }
  .day {
    margin-bottom: 10px;
  }
  .day > summary {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 10px;
    cursor: pointer;
    min-height: 44px;
    align-content: center;
    padding: 4px 0;
    list-style: none;
  }
  .day > summary::-webkit-details-marker {
    display: none;
  }
  /* A turning arrow shows each day folds. */
  .day > summary::before {
    content: '';
    width: 7px;
    height: 7px;
    border-right: 2px solid var(--mute);
    border-bottom: 2px solid var(--mute);
    transform: rotate(-45deg);
    margin-right: 4px;
    align-self: center;
    transition: transform 0.15s;
  }
  .day[open] > summary::before {
    transform: rotate(45deg);
  }
  @media (prefers-reduced-motion: reduce) {
    .day > summary::before {
      transition: none;
    }
  }
  .rows {
    list-style: none;
    margin: 2px 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .row {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 6px 10px;
  }
  .row summary,
  .plain {
    display: flex;
    gap: 10px;
    align-items: baseline;
    list-style: none;
  }
  .row summary {
    cursor: pointer;
    /* A finger-sized target without making the compact row taller. */
    margin: -6px -10px;
    padding: 6px 10px;
    min-height: 32px;
  }
  .row summary::-webkit-details-marker {
    display: none;
  }
  .when {
    flex: none;
    min-width: 64px;
    color: var(--mute);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
  }
  .what {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .what .tag,
  .what .meta {
    margin-left: 6px;
    white-space: nowrap;
  }
  .lines {
    margin: 8px 0 2px 74px;
    padding: 0;
    list-style: none;
    color: var(--ink-2);
    font-size: 15px;
    overflow-wrap: anywhere;
  }
  .lines li + li {
    margin-top: 2px;
  }
  @media (max-width: 640px) {
    .lines {
      margin-left: 0;
    }
  }
  .older {
    margin-top: 4px;
  }
  .tag.test {
    border-color: var(--bad);
    color: var(--bad);
  }
</style>
