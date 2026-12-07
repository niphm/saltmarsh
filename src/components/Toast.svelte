<script lang="ts">
  import { app } from '../lib/state/app.svelte';
</script>

<!-- The status region is always in the page (and empty when there's nothing to say), so screen readers
     announce each message. The timer pauses while the pointer or keyboard focus is on the message. -->
<div
  class="live"
  role="status"
  onmouseenter={() => app.holdToast(true)}
  onmouseleave={() => app.holdToast(false)}
  onfocusin={() => app.holdToast(true)}
  onfocusout={() => app.holdToast(false)}
>
  {#if app.toast}
    {#key app.toast.id}
      <div class="toast">
        <span>{app.toast.message}</span>
        {#if app.toast.undo}
          <button type="button" class="hit" onclick={() => app.undo()}>Undo</button>
        {/if}
      </div>
    {/key}
  {/if}
</div>

<style>
  .live {
    position: fixed;
    left: 50%;
    bottom: 16px;
    transform: translateX(-50%);
    max-width: calc(100vw - 32px);
    z-index: 20;
  }
  .toast {
    background: var(--ink);
    color: var(--bg);
    border-radius: 8px;
    padding: 8px 12px;
    display: flex;
    gap: 12px;
    align-items: center;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.4);
  }
  button {
    background: none;
    border: 1px solid currentColor;
    border-radius: 5px;
    color: inherit;
    cursor: pointer;
    padding: 1px 8px;
    font-weight: 700;
    flex: none;
  }
  /* The usual accent ring doesn't show on the ink-coloured box. */
  button:focus-visible {
    outline-color: var(--bg);
  }
  @media (max-width: 640px) {
    .live {
      left: 12px;
      right: 12px;
      transform: none;
      max-width: none;
    }
    .toast {
      justify-content: space-between;
    }
  }
</style>
