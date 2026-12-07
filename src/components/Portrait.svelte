<script lang="ts">
  import { untrack } from 'svelte';
  import { app } from '../lib/state/app.svelte';
  import { portraits } from '../lib/cloud/portraits.svelte';
  import { readPortrait } from '../lib/state/portrait';
  import { PORTRAIT_UNREADABLE } from '../lib/rules';

  /** A portrait, or the name's first letter. In edit mode it is a button that picks a new picture. */
  let { src, name, target, kind }: { src: string; name: string; target: string; kind: 'pc' | 'companion' } = $props();

  let input: HTMLInputElement | undefined = $state();
  const initial = $derived(name.trim()[0] ?? '?');
  // A saved picture is a Storage path: load it (from this device's cache when it can) and show that.
  const url = $derived(portraits.url(src));
  $effect(() => {
    const path = src;
    untrack(() => void portraits.load(path));
  });

  async function picked(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    try {
      app.setPortrait(target, await readPortrait(file, kind));
    } catch {
      app.showToast(PORTRAIT_UNREADABLE, false);
    }
  }
</script>

{#if app.edit}
  <button type="button" class="port edit" aria-label="Change picture for {name}" onclick={() => input?.click()}>
    {#if url}<img src={url} alt="" />{:else}{initial}{/if}
    <small aria-hidden="true">Change</small>
  </button>
  <input bind:this={input} type="file" accept="image/*" hidden onchange={picked} />
{:else}
  <div class="port" aria-hidden="true">
    {#if url}<img src={url} alt="" />{:else}{initial}{/if}
  </div>
{/if}

<style>
  .edit {
    position: relative;
    cursor: pointer;
    padding: 0;
    border-style: dashed;
  }
  small {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    font: 12px var(--body);
    background: rgba(0, 0, 0, 0.6);
    color: #fff;
    padding: 2px 0;
    text-align: center;
  }
</style>
