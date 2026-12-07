<script lang="ts">
  import { app } from '../lib/state/app.svelte';
</script>

<div class="toast" class:on={!!app.toast} role="status">
  {#if app.toast}
    <span>{app.toast.message}</span>
    {#if app.toast.undo}
      <button type="button" class="hit" onclick={() => app.undo()}>Undo</button>
    {/if}
  {/if}
</div>

<style>
  .toast {
    position: fixed;
    left: 50%;
    bottom: 16px;
    transform: translateX(-50%);
    background: var(--ink);
    color: var(--bg);
    border-radius: 8px;
    padding: 8px 12px;
    display: none;
    gap: 12px;
    align-items: center;
    max-width: calc(100vw - 32px);
    z-index: 20;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.4);
  }
  .on {
    display: flex;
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
  @media (max-width: 640px) {
    .toast {
      left: 12px;
      right: 12px;
      transform: none;
      max-width: none;
      justify-content: space-between;
    }
  }
</style>
