<script lang="ts">
  import { untrack } from 'svelte';
  import { app, type Dialog } from '../lib/state/app.svelte';
  import { castDialog } from '../lib/rules';
  import type { Cost } from '../lib/model/types';
  import Modal from './Modal.svelte';

  let { d: live }: { d: Extract<Dialog, { kind: 'cast' }> } = $props();
  // Each instance is keyed to one dialog. Props are live (they would read the next dialog once this one
  // closes), so keep this dialog's own object.
  const d = untrack(() => live);
  const spell = $derived(app.current.spells.find((x) => x.id === d.spellId));
  const v = $derived(spell ? castDialog(app.current, spell) : null);

  let castAs: HTMLSelectElement | undefined = $state();
</script>

{#if spell && v}
  <Modal title={v.title} onclose={() => app.closeDialog(d)}>
    {#if v.detail}<p class="meta">{v.detail}</p>{/if}

    <details>
      <summary class="meta">Change casting time</summary>
      <label class="field">
        Cast using your
        <select bind:this={castAs} value={v.defaultCost}>
          {#each v.costChoices as ch (ch.value)}
            <option value={ch.value}>{ch.label}</option>
          {/each}
        </select>
      </label>
    </details>

    <div class="opts">
      {#each v.options as o (o.level)}
        <button
          type="button"
          class="btn"
          class:pri={o.available}
          disabled={!o.available}
          onclick={() => app.cast(spell.id, o.level, (castAs?.value as Cost | undefined) ?? v.defaultCost)}>{o.label}</button
        >
      {/each}
      {#if v.empty}<p>{v.empty}</p>{/if}
    </div>

    <div class="dbtn">
      <button class="btn" type="button" onclick={() => app.closeDialog(d)}>Cancel</button>
    </div>
  </Modal>
{/if}

<style>
  summary {
    cursor: pointer;
    min-height: 44px;
    display: flex;
    align-items: center;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 14px;
    color: var(--mute);
    margin-top: 6px;
  }
  select {
    background: var(--bg);
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 6px 8px;
    color: var(--ink);
    min-height: 44px;
  }
  .opts {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .opts .btn {
    min-height: 44px;
    white-space: normal;
    text-align: left;
  }
</style>
