<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { journalView } from '../lib/rules';
  import Empty from './Empty.svelte';
  import Row from './Row.svelte';

  /** The journal: one entry per session, newest first. Writing it up is part of play, so New and Edit
      are always here, not only in edit mode. */
  let query = $state('');
  const v = $derived(journalView(app.current, query));
</script>

<div class="top">
  <input type="search" bind:value={query} placeholder="Search the journal" aria-label="Search the journal" />
  <button class="btn pri hit" type="button" onclick={() => app.openEdit({ kind: 'journal' })}>New entry</button>
</div>

<div class="sec">
  <h2>{v.count}</h2>
  {#if v.found}<p class="meta found" role="status">{v.found}</p>{/if}
  <div class="rows">
    {#each v.rows as r (r.id)}
      <Row>
        {#snippet summary()}
          <b>{r.title}</b>
          {#if r.meta}<span class="meta">{r.meta}</span>{/if}
          {#if r.preview}<span class="pv">{r.preview}</span>{/if}
        {/snippet}
        {#snippet body()}
          <div class="entry">
            {#each r.parts as p (p.label)}
              <h3>{p.label}</h3>
              <p>{p.text}</p>
            {:else}
              <p class="meta">Nothing written yet.</p>
            {/each}
            {#if r.tags.length}
              <div class="tags">{#each r.tags as t (t)}<span class="tag">{t}</span>{/each}</div>
            {/if}
          </div>
        {/snippet}
        {#snippet actions()}
          <button class="btn sm ghost hit" type="button" aria-label="Edit {r.title}" onclick={() => app.openEdit({ kind: 'journal', id: r.id })}
            >Edit</button
          >
        {/snippet}
      </Row>
    {:else}
      <Empty icon="scroll" text={v.empty} hint={query ? '' : 'Tap New entry after a session to write it up.'} />
    {/each}
  </div>
</div>

<style>
  .top {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-bottom: 12px;
  }
  input {
    flex: 1 1 auto;
    min-width: 0;
    max-width: 360px;
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 5px 10px;
    min-height: 36px;
  }
  .top .btn {
    flex: none;
  }
  .found {
    margin: 0 0 6px;
  }
  /* The start of the summary under the title while the entry is closed. */
  .pv {
    display: block;
    margin-top: 2px;
    color: var(--ink-2);
    font-size: 15px;
  }
  :global(details[open]) .pv {
    display: none;
  }
  .entry {
    white-space: normal;
  }
  h3 {
    font: 700 13px var(--body);
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--mute);
    margin: 10px 0 2px;
  }
  h3:first-child {
    margin-top: 2px;
  }
  p {
    margin: 0;
    white-space: pre-wrap;
  }
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 10px;
  }
</style>
