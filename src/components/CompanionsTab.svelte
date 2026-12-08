<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import CompanionCard from './CompanionCard.svelte';
  import Empty from './Empty.svelte';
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
  <Empty
    icon="paw"
    text="No companions yet."
    hint="A familiar, mount or sidekick added in edit mode gets its own hit points, actions and turn."
  />
{/each}
