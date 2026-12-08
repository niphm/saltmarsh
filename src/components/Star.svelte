<script lang="ts">
  /** The favorite star on a row: outlined when off, filled with the accent when on. */
  let { on, name, onclick }: { on: boolean; name: string; onclick: () => void } = $props();
</script>

<button type="button" class="star hit" aria-pressed={on} aria-label="Favorite: {name}" title={on ? 'Remove from Favorites' : 'Add to Favorites'} {onclick}>
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 16.6l-5.3 2.9 1.1-5.9-4.4-4.1 6-.8z" />
  </svg>
</button>

<style>
  .star {
    display: inline-grid;
    place-items: center;
    width: 30px;
    /* As tall as the row's other buttons, so its tap area lines up with theirs. */
    height: 26px;
    padding: 0;
    background: none;
    border: 0;
    border-radius: 6px;
    color: var(--mute);
    cursor: pointer;
    flex: none;
    /* Keeps its 44px tap area clear of the next button's. */
    margin-right: 12px;
  }
  svg {
    width: 22px;
    height: 22px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linejoin: round;
    transition: transform 0.15s;
  }
  .star:hover {
    color: var(--accent);
  }
  .star[aria-pressed='true'] {
    color: var(--accent);
  }
  .star[aria-pressed='true'] svg {
    fill: currentColor;
  }
  .star:active svg {
    transform: scale(0.85);
  }
</style>
