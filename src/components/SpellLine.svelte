<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import type { SpellRow } from '../lib/rules';
  import Row from './Row.svelte';
  import Star from './Star.svelte';

  /** A spell's row, the same in the Spellbook and under Favorites (which adds its level, as it isn't grouped). */
  let { s, showLevel = false }: { s: SpellRow; showLevel?: boolean } = $props();
</script>

<Row desc={s.desc} dim={!s.prepared}>
  {#snippet summary()}
    <b>{s.name}</b>
    {#if showLevel}<span class="tag">{s.level}</span>{/if}
    <span class="tag">{s.costLabel}</span>
    {#if s.conc}<span class="tag c" title="Concentration"
        ><span aria-hidden="true"><span class="xs">Concentration</span><span class="ph">Conc.</span></span><span class="visually-hidden"
          >Concentration</span
        ></span
      >{/if}
    {#if s.ritual}<span class="tag">Ritual</span>{/if}
    {#if !s.prepared}<span class="tag">Not prepared</span>{/if}
    {#if s.meta}<span class="meta">{s.meta}</span>{/if}
    {#if s.detail}<span class="meta">{s.detail}</span>{/if}
  {/snippet}
  {#snippet actions()}
    <Star on={s.fav} name={s.name} onclick={() => app.toggleFavorite('spell', s.id)} />
    <button class="btn pri sm hit main" type="button" disabled={!s.prepared} aria-label="Cast {s.name}" onclick={() => app.requestCast(s.id, false)}
      >Cast</button
    >
    {#if app.edit}
      <button class="btn sm ghost hit" type="button" aria-label="Edit {s.name}" onclick={() => app.openEdit({ kind: 'spell', id: s.id })}>Edit</button>
    {/if}
  {/snippet}
</Row>
