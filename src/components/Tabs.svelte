<script lang="ts">
  import { app, type TabId } from '../lib/state/app.svelte';
  import ActionsTab from './ActionsTab.svelte';
  import SpellbookTab from './SpellbookTab.svelte';
  import CompanionsTab from './CompanionsTab.svelte';
  import EquippedTab from './EquippedTab.svelte';
  import InventoryTab from './InventoryTab.svelte';
  import SheetTab from './SheetTab.svelte';

  const count = $derived(app.current.companions.length);
  const tabs = $derived<{ id: TabId; label: string }[]>([
    { id: 'actions', label: 'Actions' },
    { id: 'spells', label: 'Spellbook' },
    { id: 'items', label: 'Inventory' },
    { id: 'gear', label: 'Equipped' },
    { id: 'companions', label: count ? `Companions (${count})` : 'Companions' },
    { id: 'sheet', label: 'Sheet' },
  ]);

  function select(id: TabId, focus = false) {
    app.tab = id;
    if (focus) document.getElementById(`tab-${id}`)?.focus();
  }

  /** Arrow keys, Home and End move between tabs (the ARIA tabs pattern). */
  function key(e: KeyboardEvent, i: number) {
    const n = tabs.length;
    const to =
      e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    const t = tabs[to];
    if (!t) return;
    e.preventDefault();
    select(t.id, true);
  }
</script>

<div class="tabs" role="tablist" aria-label="Character">
  {#each tabs as t, i (t.id)}
    <button
      type="button"
      role="tab"
      id="tab-{t.id}"
      aria-selected={app.tab === t.id}
      aria-controls="tabpanel"
      tabindex={app.tab === t.id ? 0 : -1}
      onclick={() => select(t.id)}
      onkeydown={(e) => key(e, i)}>{t.label}</button
    >
  {/each}
</div>
<div class="panel" id="tabpanel" role="tabpanel" aria-labelledby="tab-{app.tab}">
  {#if app.tab === 'spells'}
    <SpellbookTab />
  {:else if app.tab === 'items'}
    <InventoryTab />
  {:else if app.tab === 'gear'}
    <EquippedTab />
  {:else if app.tab === 'companions'}
    <CompanionsTab />
  {:else if app.tab === 'sheet'}
    <SheetTab />
  {:else}
    <ActionsTab />
  {/if}
</div>

<style>
  .tabs {
    display: flex;
    gap: 4px;
    overflow-x: auto;
    border-bottom: 1px solid var(--line);
  }
  button {
    background: none;
    border: 0;
    border-bottom: 3px solid transparent;
    padding: 8px 14px;
    min-height: 44px;
    cursor: pointer;
    font-weight: 500;
    font-size: 17px;
    white-space: nowrap;
    color: var(--mute);
  }
  button[aria-selected='true'] {
    color: var(--ink);
    border-bottom-color: var(--accent);
  }
  /* The tab strip scrolls sideways, which clips anything drawn outside a tab. */
  button:focus-visible {
    outline-offset: -4px;
  }
  .panel {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  @media (max-width: 640px) {
    button {
      padding: 8px 9px;
      font-size: 15px;
    }
  }
</style>
