<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { spellbookView } from '../lib/rules';
  import Row from './Row.svelte';

  const v = $derived(spellbookView(app.current));
</script>

<div class="sec">
  <h2>
    {v.heading}
    {#if app.edit}<button class="btn sm hit" type="button" onclick={() => app.openEdit({ kind: 'spell' })}>Add spell</button>{/if}
  </h2>
</div>

{#each v.groups as g (g.level)}
  <div class="sec">
    <h2>{g.title}</h2>
    <div class="rows">
      {#each g.rows as s (s.id)}
        <Row desc={s.desc} dim={!s.prepared}>
          {#snippet summary()}
            <b>{s.name}</b>
            <span class="tag">{s.costLabel}</span>
            {#if s.conc}<span class="tag c">Concentration</span>{/if}
            {#if s.ritual}<span class="tag">Ritual</span>{/if}
            {#if !s.prepared}<span class="tag">Not prepared</span>{/if}
            {#if s.meta}<span class="meta">{s.meta}</span>{/if}
            {#if s.detail}<span class="meta">{s.detail}</span>{/if}
          {/snippet}
          {#snippet actions()}
            <button
              class="btn pri sm hit"
              type="button"
              disabled={!s.prepared}
              aria-label="Cast {s.name}"
              onclick={() => app.requestCast(s.id, false)}>Cast</button
            >
            {#if app.edit}
              <button class="btn sm ghost hit" type="button" aria-label="Edit {s.name}" onclick={() => app.openEdit({ kind: 'spell', id: s.id })}
                >Edit</button
              >
            {/if}
          {/snippet}
        </Row>
      {/each}
    </div>
  </div>
{:else}
  <div class="empty">The spellbook is empty.</div>
{/each}
