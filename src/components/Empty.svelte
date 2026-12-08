<script lang="ts">
  /**
   * The placeholder wherever a list or spot is empty: a subtle line icon and a short sentence in a dashed
   * outline, the same in every tab. `hint` adds a second, smaller line.
   */
  type Icon = 'list' | 'bolt' | 'bag' | 'spell' | 'paw' | 'scroll' | 'focus' | 'gem';
  let { text, hint = '', icon = 'list' }: { text: string; hint?: string; icon?: Icon } = $props();
</script>

<div class="empty">
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {#if icon === 'bolt'}
      <path d="M13 3 5 14h6l-1 7 8-11h-6z" />
    {:else if icon === 'bag'}
      <path d="M6 8h12l-1 12H7zM9 8V6.5a3 3 0 0 1 6 0V8" />
    {:else if icon === 'spell'}
      <path d="M12 3.5 13.8 9l5.7 1.8-5.7 1.8L12 18.5l-1.8-5.9-5.7-1.8L10.2 9z" />
    {:else if icon === 'paw'}
      <path d="M8 16.5c0-2.5 1.8-4.5 4-4.5s4 2 4 4.5c0 1.5-1.8 2.5-4 2.5s-4-1-4-2.5z" />
      <circle cx="6.5" cy="10.5" r="1.6" /><circle cx="9.8" cy="6.8" r="1.6" /><circle cx="14.2" cy="6.8" r="1.6" /><circle
        cx="17.5"
        cy="10.5"
        r="1.6"
      />
    {:else if icon === 'scroll'}
      <path d="M7 4h10v16H7zM10 8.5h4M10 12h4M10 15.5h2" />
    {:else if icon === 'focus'}
      <circle cx="12" cy="12" r="7.5" /><circle cx="12" cy="12" r="2.5" />
    {:else if icon === 'gem'}
      <path d="M7 5h10l3 4.5-8 9.5-8-9.5zM4 9.5h16" />
    {:else}
      <path d="M5 7h14M5 12h14M5 17h9" />
    {/if}
  </svg>
  <span>{text}{#if hint}<small>{hint}</small>{/if}</span>
</div>

<style>
  .empty {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 12px;
    border: 1px dashed var(--line);
    border-radius: 8px;
    color: var(--mute);
    line-height: 1.3;
  }
  svg {
    width: 20px;
    height: 20px;
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  small {
    display: block;
    font-size: 14px;
  }
</style>
