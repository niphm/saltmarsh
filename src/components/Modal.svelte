<script lang="ts" module>
  /** What opened the first of a chain of dialogs (a menu that opens the cast dialog, say). */
  let chainOpener: HTMLElement | null = null;
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';

  let { title, onclose, children }: { title: string; onclose: () => void; children: Snippet } = $props();

  let el: HTMLDialogElement | undefined = $state();
  const id = `dlg-${Math.random().toString(36).slice(2, 9)}`;

  // App state decides which dialog is open. The native close event (Escape) tells the app; closing
  // during teardown must not, or the late event would close whatever dialog opened next.
  // Closing from a button removes the dialog before close() runs, so the browser doesn't put focus
  // back; do it here. A dialog opened from inside another returns focus to whatever opened the first.
  let tearingDown = false;
  $effect(() => {
    const d = el;
    if (!d) return;
    const active = document.activeElement;
    const opener = active instanceof HTMLElement && active !== document.body && !active.closest('dialog') ? active : chainOpener;
    chainOpener = opener;
    d.showModal();
    return () => {
      tearingDown = true;
      if (d.open) d.close();
      if (!document.querySelector('dialog[open]')) {
        chainOpener = null; // the chain is over
        if (opener?.isConnected) opener.focus();
      }
    };
  });

  function handleClose() {
    if (!tearingDown) onclose();
  }
</script>

<dialog bind:this={el} aria-labelledby={id} onclose={handleClose}>
  <div class="body">
    <h3 {id}>{title}</h3>
    {@render children()}
  </div>
</dialog>

<style>
  dialog {
    background: var(--panel);
    color: var(--ink);
    border: 1px solid var(--accent);
    border-radius: 12px;
    padding: 0;
    width: min(560px, calc(100vw - 24px));
    max-height: calc(100dvh - 24px);
  }
  dialog::backdrop {
    background: rgba(0, 0, 0, 0.6);
  }
  .body {
    padding: 18px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  h3 {
    font: 700 28px/1 var(--disp);
    margin: 0;
  }
  .body :global(p) {
    margin: 0;
  }
  .body :global(.dbtn) {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
    flex-wrap: wrap;
  }
  .body :global(.dbtn .l) {
    margin-right: auto;
  }
  .body :global(.dbtn .btn) {
    min-height: 44px;
  }
</style>
