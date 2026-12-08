<script lang="ts">
  import { untrack } from 'svelte';
  import { app, type Dialog } from '../lib/state/app.svelte';
  import { oldGroupSeed, oldImportPreview } from '../lib/rules';
  import Modal from './Modal.svelte';

  /** What bringing the old tracker's data over would change, and whether to start the group inventory with it. */
  let { d: live }: { d: Extract<Dialog, { kind: 'oldImport' }> } = $props();
  const d = untrack(() => live);

  const lines = $derived(oldImportPreview(app.current, d.data));
  const seed = $derived(app.groupEmpty ? oldGroupSeed(d.data) : null);
  let seedGroup = $state(true);
  const any = $derived(lines.length > 0 || (!!seed && seedGroup));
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
  {#if seed}
    <label class="ck">
      <input type="checkbox" bind:checked={seedGroup} />
      Start the group inventory with this copy of the old Group inventory: {seed.text}. Everyone in the group shares it, and this can't be undone.
    </label>
  {/if}
  <div class="dbtn">
    <button class="btn" type="button" onclick={() => app.closeDialog(d)}>Cancel</button>
    <button class="btn pri" type="button" disabled={!any} onclick={() => app.bringOld(d, seedGroup)}>Bring it over</button>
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
  .ck {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    margin: 12px 0 4px;
  }
  .ck input {
    margin-top: 4px;
    width: 20px;
    height: 20px;
    flex: none;
  }
</style>
