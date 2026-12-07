<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import CompanionCard from './CompanionCard.svelte';
</script>

<div class="sec">
  <h2>
    Pets and companions
    {#if app.edit}
      <button class="btn sm hit" type="button" onclick={() => app.openEdit({ kind: 'companion' })}>Add companion</button>
    {/if}
  </h2>
</div>
{#each app.current.companions as p (p.id)}
  <CompanionCard {p} />
{:else}
  <div class="empty">No companions yet. Add a familiar, mount, beast or sidekick in edit mode and it gets its own hit points, actions and turn.</div>
{/each}
