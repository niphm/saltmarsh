<script lang="ts">
  import { untrack } from 'svelte';
  import { app, type Dialog } from '../lib/state/app.svelte';
  import { oldImportPreview } from '../lib/rules';
  import Modal from './Modal.svelte';

  /** What bringing the old tracker's data over would change. The old Group inventory stays behind. */
  let { d: live }: { d: Extract<Dialog, { kind: 'oldImport' }> } = $props();
  const d = untrack(() => live);

  const lines = $derived(oldImportPreview(app.current, d.data));
</script>

<Modal title="Bring over your old tracker data" onclose={() => app.closeDialog(d)}>
  <p>
    {d.from === 'file' ? 'From the backup file' : 'Found on this device'}, for {app.current.name}.
    {#if lines.length}This replaces what's here with the old tracker's:{/if}
  </p>
  {#if lines.length}
    <ul class="lines">
      {#each lines as l (l)}<li>{l}</li>{/each}
    </ul>
    <p class="meta">Items only in this app stay as they are. Undo puts everything back.</p>
  {:else}
    <p class="meta">This character already matches the old tracker.</p>
  {/if}
  <div class="dbtn">
    <button class="btn" type="button" onclick={() => app.closeDialog(d)}>Cancel</button>
    <button class="btn pri" type="button" disabled={!lines.length} onclick={() => app.bringOld(d)}>Bring it over</button>
  </div>
</Modal>

<style>
  .lines {
    margin: 0 0 8px;
    padding-left: 20px;
  }
  .lines li {
    margin: 3px 0;
  }
</style>
