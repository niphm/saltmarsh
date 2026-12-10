<script lang="ts">
  import { app } from './lib/state/app.svelte';
  import TopBar from './components/TopBar.svelte';
  import CharacterHeader from './components/CharacterHeader.svelte';
  import CombatCard from './components/CombatCard.svelte';
  import ResourcesStrip from './components/ResourcesStrip.svelte';
  import CompanionCard from './components/CompanionCard.svelte';
  import Tabs from './components/Tabs.svelte';
  import Dialogs from './components/Dialogs.svelte';
  import Toast from './components/Toast.svelte';
  import SignIn from './components/SignIn.svelte';
  import { firstVideo, type TourVideo } from './lib/rules';
  import VIDEOS from './lib/data/videos.json';

  /** The notice offers the first video, the highlights. */
  const highlights = firstVideo(VIDEOS as TourVideo[]);

  const c = $derived(app.current);
  const companion = $derived(app.actor.companion);
  /** In admin mode, the player whose character is open (when it isn't this player's own). */
  const otherPlayer = $derived(app.foreign[c.id]?.username ?? '');

  let main: HTMLElement | undefined = $state();

  /** Ctrl+Z (Cmd+Z on a Mac) undoes the last change, except while typing or in a dialog. */
  function shortcut(e: KeyboardEvent) {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'z') return;
    const t = e.target as HTMLElement | null;
    if (t?.closest('input, textarea, select, [contenteditable], dialog') || app.needsSignIn) return;
    e.preventDefault();
    app.undo();
  }

  // When the focused control disappears (an effect ended, Undo used, the companion's turn closed), the
  // browser drops focus to the very top of the page. Put it on the main area instead, so the next Tab
  // continues from there.
  $effect(() => {
    let last: Element | null = null;
    const track = (e: FocusEvent) => (last = e.target as Element);
    const watch = new MutationObserver(() => {
      const now = document.activeElement;
      if (now && now !== document.body) {
        last = now; // focus events don't fire while the window is in the background
        return;
      }
      if (!last || last.isConnected) return;
      if (document.querySelector('dialog[open]')) return;
      last = null;
      main?.focus({ preventScroll: true });
    });
    document.addEventListener('focusin', track);
    watch.observe(document.body, { childList: true, subtree: true });
    return () => {
      document.removeEventListener('focusin', track);
      watch.disconnect();
    };
  });

  // Came from the old tracker's "New" button: offer its saved data as soon as the character is in.
  $effect(() => {
    if (app.arrivalReady) app.arrivalImport();
  });

  // The theme, and the browser bar in the theme's page colour.
  $effect(() => {
    document.body.dataset.skin = c.skin;
    const bg = getComputedStyle(document.body).getPropertyValue('--bg').trim();
    if (bg) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
  });
  $effect(() => {
    document.body.toggleAttribute('data-edit', app.edit);
  });
</script>

{#if app.needsSignIn}
  <SignIn />
{:else}
  <div class="wrap">
    <TopBar />

    <main bind:this={main} tabindex="-1">
      {#if !app.tourSeen && !companion && highlights}
        <div class="note tour" role="status">
          <span><b>New:</b> see the highlights ({highlights.length}). More how-to videos under <b>?</b> at the top.</span>
          <span class="nb">
            <button class="btn sm pri hit" type="button" onclick={() => app.openVideos(highlights.id)}>Watch</button>
            <button class="btn sm ghost hit x" type="button" aria-label="Close" onclick={() => app.closeTourNotice()}>×</button>
          </span>
        </div>
      {/if}

      {#if app.adminMode || app.testMode}
        <div class="note admin" class:test={app.testMode} role="status">
          <span>
            {#if otherPlayer}
              <b>Admin:</b> {c.name} is {otherPlayer}'s character. Changes save to their account. If they change it at the same time,
              the last save wins.
            {:else if app.adminMode}
              <b>Admin mode.</b> Pick any player's character from the list.
            {/if}
            {#if app.testMode}<b>Test mode is on.</b> History made now is marked test and shown only in test mode.{/if}
          </span>
          <button class="btn sm hit" class:pri={app.testMode} type="button" aria-pressed={app.testMode} onclick={() => void app.toggleTestMode()}
            >Test mode</button
          >
        </div>
      {/if}

      {#if c.example}
        <div class="note">
          <span
            ><b>Example character.</b> The stats, spells and otter are made up so you can try everything. Edit them, or start a new
            character.</span
          >
          <button class="btn sm hit" type="button" onclick={() => app.keepCharacter()}>Keep as mine</button>
        </div>
      {/if}

      {#if app.oldCard && !companion}
        <div class="note" role="status">
          <span><b>Found your old tracker data</b> for {c.name} on this device. Bring it over?</span>
          <span class="nb">
            <button class="btn sm pri hit" type="button" onclick={() => app.openOldImport()}>Review</button>
            <button class="btn sm hit" type="button" onclick={() => app.oldLater()}>Not now</button>
          </span>
        </div>
      {/if}

      {#if !companion}
        <CharacterHeader />
      {/if}

      <CombatCard />

      {#if companion}
        <div class="dock">
          <CompanionCard p={companion} docked />
        </div>
        <div>
          <button class="btn hit" type="button" onclick={() => app.setActor('pc')}>Back to {c.name}</button>
        </div>
      {:else}
        <ResourcesStrip />
        <Tabs />
      {/if}
    </main>
  </div>
{/if}

<Dialogs />
<Toast />

<svelte:window onkeydown={shortcut} />

<style>
  .wrap {
    max-width: 1080px;
    margin: 0 auto;
    padding: 12px 16px 96px;
  }
  .wrap,
  main {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  /* Focus lands here only as a fallback (see above); no ring around the whole page. */
  main:focus {
    outline: none;
  }
  .note {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 12px;
    align-items: center;
    justify-content: space-between;
    background: var(--panel);
    border: 1px dashed var(--accent);
    border-radius: 8px;
    padding: 8px 12px;
    font-size: 15px;
  }
  .nb {
    display: flex;
    gap: 8px;
  }
  .note.tour {
    border-style: solid;
    flex-wrap: nowrap;
  }
  .note.tour .nb {
    align-items: center;
    flex: none;
  }
  .x {
    font-size: 20px;
    line-height: 1;
    padding: 0 8px;
  }
  .note.admin {
    border-style: solid;
  }
  .note.test {
    border-color: var(--bad);
  }
  .dock {
    margin-top: -12px;
  }
</style>
