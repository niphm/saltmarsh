<script lang="ts">
  import type { Snippet } from 'svelte';

  /** A compact row: name and details on the left, buttons on the right, description expands on tap.
      `body`, when given, replaces the plain-text description (e.g. a journal entry's headed parts). */
  let {
    summary,
    desc = '',
    body,
    actions,
    dim = false,
  }: { summary: Snippet; desc?: string; body?: Snippet; actions: Snippet; dim?: boolean } = $props();

  // The buttons' size, so the name and details can flow around them (see the CSS).
  let w = $state(0);
  let h = $state(0);
</script>

<div class="row" class:dim style:--rbw="{w}px" style:--rbh="{h}px">
  <details>
    <summary>{@render summary()}</summary>
    {#if body}
      <div class="desc">{@render body()}</div>
    {:else if desc}
      <div class="desc">{desc}</div>
    {:else}
      <div class="desc meta">No description yet.</div>
    {/if}
  </details>
  <div class="rb" bind:clientWidth={w} bind:clientHeight={h}>{@render actions()}</div>
</div>

<style>
  /* The buttons sit at the top right. The name and details flow around them: beside them on the first
     line, then the full width of the row, so long details don't stack up in a narrow column. The buttons
     stay after the name in the page, for screen readers and keyboard order. */
  .row {
    position: relative;
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 7px 10px;
  }
  /* Dimmed (an unprepared spell, a used-up item): the name is muted and the border dashed. The text stays
     readable; disabled buttons have their own dashed look. */
  .dim {
    border-style: dashed;
  }
  .dim summary :global(b) {
    color: var(--mute);
  }
  summary {
    position: relative;
    display: flow-root;
    cursor: pointer;
    list-style: none;
    min-height: 28px;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  /* Space kept for the buttons beside the first line only: 20px is less than a line's height, so the
     second line gets the full width. If the buttons wrap onto a second row (edit mode on a narrow phone),
     the space takes their full height instead (the clamp switches above one row, 32px). */
  summary::before {
    content: '';
    float: right;
    width: calc(var(--rbw) + 10px);
    height: clamp(20px, calc((var(--rbh) - 32px) * 100), var(--rbh));
  }
  /* Tags and details stay whole and wrap to the next line as a unit. The name wraps like ordinary text,
     so a long one continues on the next line instead of running under the buttons. */
  summary > :global(*) {
    display: inline-block;
    margin-right: 10px;
    vertical-align: baseline;
  }
  summary > :global(b) {
    display: inline;
    overflow-wrap: anywhere;
  }
  /* The row's padding counts as part of the tap area for opening the description. */
  summary::after {
    content: '';
    position: absolute;
    inset: -7px -10px;
  }
  summary :global(b) {
    font-size: 17px;
  }
  /* 2px above the text's top, which centres the buttons on the name and clears the second line. */
  .rb {
    position: absolute;
    top: 5px;
    right: 10px;
    max-width: calc(100% - 20px);
    display: flex;
    gap: 6px;
    align-items: center;
    flex-wrap: wrap;
    justify-content: flex-end;
  }
  /* The buttons' 44px tap areas reach up into the gap above the row rather than down over the second
     line, so tapping the details opens the description instead of casting or using something. */
  .rb :global(.hit::after) {
    top: auto;
    bottom: -2px;
    transform: translateX(-50%);
  }
  @media (max-width: 640px) {
    .row {
      padding: 7px 9px;
    }
    .rb {
      right: 9px;
      max-width: calc(100% - 18px);
    }
    summary::after {
      inset: -7px -9px;
    }
    summary :global(b) {
      font-size: 16px;
    }
  }
</style>
