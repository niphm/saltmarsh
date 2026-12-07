<script lang="ts">
  import type { Snippet } from 'svelte';

  /** A compact row: name and details on the left, buttons on the right, description expands on tap. */
  let { summary, desc, actions, dim = false }: { summary: Snippet; desc: string; actions: Snippet; dim?: boolean } = $props();
</script>

<div class="row" class:dim>
  <details>
    <summary>{@render summary()}</summary>
    {#if desc}
      <div class="desc">{desc}</div>
    {:else}
      <div class="desc meta">No description yet.</div>
    {/if}
  </details>
  <div class="rb">{@render actions()}</div>
</div>

<style>
  .row {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 8px 10px;
    display: flex;
    gap: 10px;
    align-items: flex-start;
  }
  .dim {
    opacity: 0.55;
  }
  details {
    flex: 1;
    min-width: 0;
  }
  summary {
    cursor: pointer;
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    gap: 2px 10px;
    align-items: baseline;
    min-height: 28px;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary :global(b) {
    font-size: 17px;
  }
  .rb {
    display: flex;
    gap: 6px;
    align-items: center;
    flex-wrap: wrap;
    justify-content: flex-end;
  }
  @media (max-width: 640px) {
    .row {
      flex-wrap: wrap;
      padding: 7px 9px;
    }
    details {
      flex: 1 1 130px;
    }
    .rb {
      margin-left: auto;
    }
    summary :global(b) {
      font-size: 16px;
    }
  }
</style>
