<script lang="ts">
  import { SAVE_LABEL, app } from '../lib/state/app.svelte';
  import { skinChoices } from '../lib/rules';

  const skins = $derived(skinChoices(app.current));
  /** Admin mode: other players' characters, listed after this player's own. */
  const others = $derived(app.adminMode ? app.adminList.filter((a) => a.owner !== app.account?.id) : []);
  const SAVE_ALERT = ['offline', 'error', 'device'];
</script>

<header class="top">
  <select aria-label="Character" value={app.current.id} onchange={(e) => app.selectCharacter(e.currentTarget.value)}>
    {#if others.length}
      <optgroup label="Your characters">
        {#each app.own as ch (ch.id)}<option value={ch.id}>{ch.name}</option>{/each}
      </optgroup>
      <optgroup label="Other players">
        {#each others as a (a.id)}<option value={a.id}>{a.name} ({a.username})</option>{/each}
      </optgroup>
    {:else}
      {#each app.own as ch (ch.id)}
        <option value={ch.id}>{ch.name}</option>
      {/each}
    {/if}
  </select>
  {#if app.edit}
    <button class="btn sm hit" type="button" onclick={() => app.newCharacter()}>New character</button>
  {/if}
  <span class="sync" data-s={app.saveStatus}>{SAVE_LABEL[app.saveStatus]}</span>
  <!-- Screen readers hear about saving only when it goes wrong. -->
  <span class="visually-hidden" role="status">{SAVE_ALERT.includes(app.saveStatus) ? SAVE_LABEL[app.saveStatus] : ''}</span>
  {#if app.account}
    <button class="btn sm ghost hit out" type="button" onclick={() => void app.signOut()}>Sign out</button>
  {/if}
  <span class="sp"></span>
  {#if app.edit}
    <span class="skins" role="group" aria-label="Theme">
      {#each skins as s (s.id)}
        <button type="button" class="skin" aria-pressed={s.on} aria-label="{s.name} theme" title="{s.name} theme" onclick={() => app.setSkin(s.id)}>
          <span class="swatch" data-skin={s.id}></span>
        </button>
      {/each}
    </span>
  {/if}
  <button class="btn sm hit" type="button" onclick={() => app.rest('short')}>Short rest</button>
  <button class="btn sm hit" type="button" onclick={() => app.rest('long')}>Long rest</button>
  {#if app.edit}
    <button class="btn sm hit" type="button" onclick={() => app.openEdit({ kind: 'character' })}>Character details</button>
  {/if}
  <button class="btn sm hit" class:pri={app.edit} type="button" onclick={() => app.toggleEdit()}
    >{app.edit ? 'Done editing' : 'Edit'}</button
  >
  {#if app.isAdmin}
    <button class="btn sm hit" class:pri={app.adminMode} type="button" aria-pressed={app.adminMode} onclick={() => void app.toggleAdmin()}>Admin</button>
  {/if}
  <!-- Last: the top right corner on a wide screen, the end of the second line on a phone. -->
  <button class="btn sm ghost hit help" type="button" aria-label="How-to videos" title="How-to videos" onclick={() => app.openVideos()}>?</button>
</header>

<style>
  .top {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    border: 1px dashed transparent;
    border-radius: 8px;
  }
  /* Edit mode is plain to see: the bar is tinted and outlined. */
  :global(body[data-edit]) .top {
    background: color-mix(in srgb, var(--accent) 14%, var(--bg));
    border-color: var(--accent);
    padding: 6px 8px;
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
  /* The how-to videos: a round ?, its tap area 44px (.hit), pushed to the end of its line. */
  .help {
    margin-left: auto;
    width: 32px;
    height: 32px;
    min-height: 32px;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 50%;
    font-weight: 700;
    font-size: 16px;
  }
  .sync {
    min-width: 0;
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
  .sync[data-s='cloud']::before {
    background: var(--good);
  }
  .sync[data-s='saving']::before,
  .sync[data-s='connecting']::before {
    background: var(--accent);
    animation: pulse 1.2s ease-in-out infinite;
  }
  .sync[data-s='offline']::before {
    background: transparent;
    box-shadow: inset 0 0 0 2px var(--mute);
  }
  .sync[data-s='error']::before,
  .sync[data-s='device']::before {
    background: var(--bad);
  }
  @keyframes pulse {
    50% {
      opacity: 0.3;
    }
  }
  /* Small circles with a finger-sized button around each. The negative margin keeps the bar's height. */
  .skins {
    display: flex;
    margin: -10px 0;
  }
  .skin {
    --ring: var(--line);
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    display: grid;
    place-items: center;
  }
  .skin:hover {
    --ring: var(--accent);
  }
  .skin[aria-pressed='true'] {
    --ring: var(--ink);
  }
  .swatch {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: linear-gradient(135deg, var(--bg) 50%, var(--accent) 50%);
    box-shadow: 0 0 0 2px var(--ring);
  }
  @media (max-width: 640px) {
    /* Capped, so a long name (admin mode lists every player's) leaves room for the save light and Sign out. */
    select {
      min-height: 44px;
      max-width: 46vw;
    }
    .sp {
      flex-basis: 100%;
      height: 0;
    }
    /* The top right corner, at the end of the first line. */
    .out {
      margin-left: auto;
    }
    /* The swatches get a line of their own. The 10px either side is the empty part of the outer
       buttons, so the circles line up with the bar's edge and eight fit on a 390px phone. */
    .skins {
      flex-basis: calc(100% + 20px);
      margin: -10px;
    }
  }
  /* Narrower phones: two rows of four. */
  @media (max-width: 381px) {
    .skins {
      display: grid;
      grid-template-columns: repeat(4, 44px);
    }
  }
</style>
