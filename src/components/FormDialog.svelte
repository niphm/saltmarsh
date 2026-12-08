<script lang="ts">
  import { untrack } from 'svelte';
  import { app, type Dialog } from '../lib/state/app.svelte';
  import type { FormValues } from '../lib/rules';
  import Modal from './Modal.svelte';

  let { d: live }: { d: Extract<Dialog, { kind: 'form' }> } = $props();
  // Each instance is keyed to one dialog. Props are live (they would read the next dialog once this one
  // closes), so keep this dialog's own object.
  const d = untrack(() => live);
  const id = `f-${Math.random().toString(36).slice(2, 9)}`;

  let values = $state<FormValues>({ ...d.form.values });
  let error = $state('');
  let formEl: HTMLFormElement | undefined = $state();

  // The dialog focuses its first box on opening. Select its text so typing replaces it (e.g. "New character").
  $effect(() => {
    const first = formEl?.querySelector('input[type="text"]');
    if (first instanceof HTMLInputElement && first === document.activeElement) first.select();
  });

  function submit(e: SubmitEvent) {
    e.preventDefault();
    error = app.saveForm(d, $state.snapshot(values));
  }
</script>

<Modal title={d.form.title} onclose={() => app.closeDialog(d)}>
  {#if d.form.message}<p>{d.form.message}</p>{/if}
  <form bind:this={formEl} onsubmit={submit}>
    <div class="ff">
      {#each d.form.fields as f (f.key)}
        {#if f.type === 'check'}
          <label class="ck" class:w={f.wide}>
            <input
              type="checkbox"
              checked={values[f.key] === true}
              onchange={(e) => (values[f.key] = e.currentTarget.checked)}
            />{f.label}
          </label>
        {:else if f.type === 'select'}
          <label class:w={f.wide} for="{id}-{f.key}">
            {f.label}
            <select id="{id}-{f.key}" bind:value={values[f.key]}>
              {#each f.options ?? [] as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
            </select>
          </label>
        {:else if f.type === 'textarea'}
          <label class="w" for="{id}-{f.key}">
            {f.label}
            <textarea id="{id}-{f.key}" bind:value={values[f.key]}></textarea>
          </label>
        {:else if f.type === 'date'}
          <label class:w={f.wide} for="{id}-{f.key}">
            {f.label}
            <input id="{id}-{f.key}" type="date" bind:value={values[f.key]} />
          </label>
        {:else if f.type === 'number'}
          <label class="n" class:w={f.wide} for="{id}-{f.key}">
            {f.label}
            <input
              id="{id}-{f.key}"
              type="number"
              inputmode="numeric"
              step="1"
              min={f.min}
              max={f.max}
              bind:value={values[f.key]}
            />
          </label>
        {:else}
          <label class:w={f.wide} for="{id}-{f.key}">
            {f.label}
            <input id="{id}-{f.key}" type="text" required={f.required} autocomplete="off" bind:value={values[f.key]} />
          </label>
        {/if}
      {/each}
    </div>
    {#if error}<p class="err" role="alert">{error}</p>{/if}
    <div class="dbtn">
      {#if d.form.canDelete}
        <button class="btn danger l" type="button" onclick={() => app.deleteFromForm(d)}>Delete</button>
      {/if}
      <button class="btn" type="button" onclick={() => app.closeDialog(d)}>Cancel</button>
      <button class="btn pri" type="submit">Save</button>
    </div>
  </form>
</Modal>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .ff {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 14px;
    color: var(--mute);
    min-width: 0;
  }
  .w {
    grid-column: 1 / -1;
  }
  .ck {
    flex-direction: row;
    align-items: center;
    gap: 10px;
    color: var(--ink);
    font-size: 16px;
    min-height: 44px;
    cursor: pointer;
  }
  .ck input {
    width: 20px;
    height: 20px;
    flex: none;
    accent-color: var(--accent);
  }
  input:not([type='checkbox']),
  select,
  textarea {
    background: var(--bg);
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 6px 8px;
    color: var(--ink);
    width: 100%;
    min-height: 40px;
    font-size: 16px;
  }
  textarea {
    min-height: 90px;
    resize: vertical;
  }
  .err {
    color: var(--bad);
    font-weight: 700;
  }
  /* Phone: one column, but short number boxes stay two to a row. */
  @media (max-width: 640px) {
    label:not(.n) {
      grid-column: 1 / -1;
    }
    input:not([type='checkbox']),
    select {
      min-height: 44px;
    }
  }
</style>
