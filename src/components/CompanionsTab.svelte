<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import CompanionCard from './CompanionCard.svelte';
</script>

<div class="sec"><h2>Pets and companions</h2></div>
{#each app.current.companions as p (p.id)}
  <CompanionCard {p} />
{:else}
  <div class="empty">No companions yet.</div>
{/each}
