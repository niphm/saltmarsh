<script lang="ts">
  import { SAVE_LABEL, app } from '../lib/state/app.svelte';
</script>

<header class="top">
  <select aria-label="Character" value={app.current.id} onchange={(e) => app.selectCharacter(e.currentTarget.value)}>
    {#each app.characters as ch (ch.id)}
      <option value={ch.id}>{ch.name}</option>
    {/each}
  </select>
  <span class="sync" data-s={app.saveStatus}>{SAVE_LABEL[app.saveStatus]}</span>
  <span class="sp"></span>
  <button class="btn sm hit" type="button" onclick={() => app.rest('short')}>Short rest</button>
  <button class="btn sm hit" type="button" onclick={() => app.rest('long')}>Long rest</button>
</header>

<style>
  .top {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  select {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 6px 8px;
    max-width: 100%;
    min-height: 40px;
  }
  .sp {
    flex: 1;
  }
  .sync {
    font-size: 14px;
    color: var(--mute);
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .sync::before {
    content: '';
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--mute);
  }
  .sync[data-s='error']::before {
    background: var(--bad);
  }
  @media (max-width: 640px) {
    .sp {
      flex-basis: 100%;
      height: 0;
    }
  }
</style>
