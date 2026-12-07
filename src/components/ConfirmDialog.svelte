<script lang="ts">
  import { untrack } from 'svelte';
  import { app, type Dialog } from '../lib/state/app.svelte';
  import Modal from './Modal.svelte';

  let { d: live }: { d: Extract<Dialog, { kind: 'confirm' }> } = $props();
  // Each instance is keyed to one dialog. Props are live (they would read the next dialog once this one
  // closes), so keep this dialog's own object.
  const d = untrack(() => live);

  function confirm() {
    app.closeDialog(d);
    d.onConfirm();
  }
</script>

<Modal title={d.title} onclose={() => app.closeDialog(d)}>
  <p>{d.message}</p>
  <div class="dbtn">
    <button class="btn" type="button" onclick={() => app.closeDialog(d)}>Cancel</button>
    <button class="btn" class:pri={!d.danger} class:danger={d.danger} type="button" onclick={confirm}>{d.confirmLabel}</button>
  </div>
</Modal>
