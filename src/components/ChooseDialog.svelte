<script lang="ts">
  import { untrack } from 'svelte';
  import { app, type Dialog } from '../lib/state/app.svelte';
  import type { ChoiceOption } from '../lib/rules';
  import Modal from './Modal.svelte';

  let { d: live }: { d: Extract<Dialog, { kind: 'choose' }> } = $props();
  // Each instance is keyed to one dialog. Props are live (they would read the next dialog once this one
  // closes), so keep this dialog's own object.
  const d = untrack(() => live);

  function choose(o: ChoiceOption) {
    app.closeDialog(d);
    if (!o.current) d.onChoose(o.value);
  }
</script>

<Modal title={d.title} onclose={() => app.closeDialog(d)}>
  <p class="meta">{d.message}</p>
  <div class="opts">
    {#each d.options as o (o.value)}
      <button type="button" class="btn" class:current={o.current} aria-current={o.current ? 'true' : undefined} onclick={() => choose(o)}>
        <b>{o.label}</b>
        {#if o.current}<span class="note">now here</span>{:else if o.note}<span class="note">{o.note}</span>{/if}
      </button>
    {/each}
  </div>
  <div class="dbtn">
    <button class="btn" type="button" onclick={() => app.closeDialog(d)}>Cancel</button>
  </div>
</Modal>

<style>
  p {
    margin: 0;
  }
  .opts {
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-height: min(56vh, 520px);
    overflow-y: auto;
    padding: 2px;
  }
  .opts .btn {
    min-height: 44px;
    white-space: normal;
    text-align: left;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 10px;
  }
  .opts b {
    font-weight: 500;
  }
  .current {
    border-color: var(--accent);
  }
  .note {
    color: var(--mute);
    font-size: 14px;
  }
</style>
