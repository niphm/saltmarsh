<script lang="ts">
  import { app, type TabId } from '../lib/state/app.svelte';
  import ActionsTab from './ActionsTab.svelte';
  import SpellbookTab from './SpellbookTab.svelte';
  import CompanionsTab from './CompanionsTab.svelte';
  import EquippedTab from './EquippedTab.svelte';
  import InventoryTab from './InventoryTab.svelte';
  import SheetTab from './SheetTab.svelte';
  import JournalTab from './JournalTab.svelte';
  import HistoryTab from './HistoryTab.svelte';

  const count = $derived(app.current.companions.length);
  const tabs = $derived<{ id: TabId; label: string }[]>([
    { id: 'actions', label: 'Actions' },
    { id: 'spells', label: 'Spellbook' },
    { id: 'items', label: 'Inventory' },
    { id: 'gear', label: 'Equipped' },
    { id: 'companions', label: count ? `Companions (${count})` : 'Companions' },
    { id: 'sheet', label: 'Sheet' },
    { id: 'journal', label: 'Journal' },
    { id: 'history', label: 'History' },
  ]);

  let strip: HTMLDivElement | undefined = $state();
  let moreLeft = $state(false);
  let moreRight = $state(false);
  const EDGE = 28; // the width of the fade at each end

  /** Fade an end of the strip when more tabs are past it. */
  function edges() {
    if (!strip) return;
    moreLeft = strip.scrollLeft > 1;
    moreRight = strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 1;
  }

  $effect(() => {
    if (!strip) return;
    const ro = new ResizeObserver(edges);
    ro.observe(strip);
    return () => ro.disconnect();
  });

  // Bring the selected tab fully into view, clear of the fades. Only the strip scrolls, never the page.
  $effect(() => {
    const id = app.tab;
    void tabs.length;
    if (!strip) return;
    const b = strip.querySelector<HTMLElement>(`#tab-${id}`);
    if (!b) return;
    const left = b.offsetLeft - EDGE;
    const right = b.offsetLeft + b.offsetWidth + EDGE - strip.clientWidth;
    const to = left < strip.scrollLeft ? left : right > strip.scrollLeft ? right : null;
    if (to === null) return;
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    strip.scrollTo({ left: Math.max(0, to), behavior });
  });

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

<div class="tabs" class:more-left={moreLeft} class:more-right={moreRight} role="tablist" aria-label="Character" bind:this={strip} onscroll={edges}>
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
  {:else if app.tab === 'journal'}
    <JournalTab />
  {:else if app.tab === 'history'}
    <HistoryTab />
  {:else}
    <ActionsTab />
  {/if}
</div>

<style>
  .tabs {
    position: relative;
    display: flex;
    gap: 4px;
    overflow-x: auto;
    scrollbar-width: none;
    border-bottom: 1px solid var(--line);
    /* A flick stops on a tab boundary rather than halfway through a label. */
    scroll-snap-type: x proximity;
    scroll-padding-inline: 28px;
    --fade-l: 0px;
    --fade-r: 0px;
    mask-image: linear-gradient(to right, transparent 0, #000 var(--fade-l), #000 calc(100% - var(--fade-r)), transparent 100%);
  }
  .tabs::-webkit-scrollbar {
    display: none;
  }
  /* More tabs off screen: that end fades out. */
  .more-left {
    --fade-l: 28px;
  }
  .more-right {
    --fade-r: 28px;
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
    border-radius: 6px 6px 0 0;
    scroll-snap-align: start;
    flex: none;
  }
  button:hover {
    color: var(--ink);
  }
  /* The selected tab: full-strength text, the accent underline and a tint of the accent behind it. */
  button[aria-selected='true'] {
    color: var(--ink);
    border-bottom-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 16%, transparent);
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
