<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { abilityGroups } from '../lib/rules';
  import Row from './Row.svelte';

  const groups = $derived(abilityGroups(app.current));
</script>

{#each groups as g (g.cost)}
  <div class="sec">
    <h2>
      {g.title}
      {#if app.edit && g.cost === 'action'}
        <button class="btn sm hit" type="button" onclick={() => app.openEdit({ kind: 'ability' })}>Add ability</button>
      {/if}
    </h2>
    <div class="rows">
      {#each g.rows as x (x.id)}
        <Row desc={x.desc}>
          {#snippet summary()}
            <b>{x.name}</b>
            {#if x.detail}<span class="meta">{x.detail}</span>{/if}
            {#if x.resource}<span class="tag c">{x.resource}</span>{/if}
          {/snippet}
          {#snippet actions()}
            <button class="btn pri sm hit" type="button" aria-label="Use {x.name}" onclick={() => app.useAbility(x.id)}>Use</button>
            {#if app.edit}
              <button class="btn sm ghost hit" type="button" aria-label="Edit {x.name}" onclick={() => app.openEdit({ kind: 'ability', id: x.id })}
                >Edit</button
              >
            {/if}
          {/snippet}
        </Row>
      {:else}
        <div class="empty">Nothing here yet.</div>
      {/each}
    </div>
    {#if g.universal.length}
      <div class="common" role="group" aria-labelledby="anyone-can-{g.cost}">
        <span class="meta" id="anyone-can-{g.cost}">Anyone can:</span>
        {#each g.universal as u (u.name)}
          <button class="btn sm hit" type="button" title={u.help} onclick={() => app.useUniversal(u.name)}>{u.name}</button>
        {/each}
      </div>
    {/if}
  </div>
{/each}

<style>
  .common {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    margin-top: 8px;
  }
  /* Room between wrapped rows for the enlarged tap areas. */
  @media (max-width: 640px) {
    .common {
      gap: 10px 6px;
    }
  }
</style>
