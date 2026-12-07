<script lang="ts">
  import { app } from './lib/state/app.svelte';
  import TopBar from './components/TopBar.svelte';
  import CombatCard from './components/CombatCard.svelte';
  import ResourcesStrip from './components/ResourcesStrip.svelte';
  import CompanionCard from './components/CompanionCard.svelte';
  import Dialogs from './components/Dialogs.svelte';
  import Toast from './components/Toast.svelte';

  const c = $derived(app.current);
  const companion = $derived(app.actor.companion);

  $effect(() => {
    document.body.dataset.skin = c.skin;
  });
</script>

<div class="wrap">
  <TopBar />

  {#if c.example}
    <div class="note">
      <span><b>Example character.</b> The stats, spells and otter are made up so you can try everything.</span>
    </div>
  {/if}

  <CombatCard />

  {#if companion}
    <div class="dock">
      <CompanionCard p={companion} docked />
    </div>
    <div>
      <button class="btn" type="button" onclick={() => app.setActor('pc')}>Back to {c.name}</button>
    </div>
  {:else}
    <ResourcesStrip />
    <p class="later">
      The character header, Actions and Spellbook tabs, inventory, the body view and editing arrive in the next
      phases. For now, try the combat card: start combat, tap a coin, cast a spell, switch to {c.companions[0]?.name ?? 'a companion'}.
    </p>
  {/if}
</div>

<Dialogs />
<Toast />

<style>
  .wrap {
    max-width: 1080px;
    margin: 0 auto;
    padding: 12px 16px 96px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .note {
    background: var(--panel);
    border: 1px dashed var(--accent);
    border-radius: 8px;
    padding: 8px 12px;
    font-size: 15px;
  }
  .dock {
    margin-top: -12px;
  }
  .later {
    color: var(--mute);
    font-size: 15px;
    margin: 4px 2px;
    max-width: 65ch;
  }
</style>
