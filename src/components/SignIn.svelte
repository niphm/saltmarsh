<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { APP_NAME } from '../lib/config';
  import flag from '../assets/oar-else-flag.webp';
  import { USERNAME_MAX } from '../lib/cloud/account';

  let username = $state(app.account?.username ?? '');
  let password = $state('');
  let error = $state('');
  let busy = $state(false);
  let form: HTMLFormElement | undefined = $state();

  // iPhones open the keyboard whenever a text box gets focus during a tap, and Safari can hand focus to
  // the first box by itself (on load, or as the Sign out dialog closes), covering most of the page. So
  // for the first moments on this screen a box only takes focus from a tap on it (or its label) or from
  // the keyboard; otherwise it's let go (David, 2026-12-10).
  $effect(() => {
    const f = form;
    if (!f) return;
    const shown = performance.now();
    let tapped: EventTarget | null = null;
    let keyed = false;
    const box = (el: unknown) => (el instanceof HTMLInputElement && f.contains(el) ? el : null);
    const down = (e: PointerEvent) => (tapped = e.target);
    const key = () => (keyed = true);
    const focus = (e: FocusEvent) => {
      const b = box(e.target);
      if (!b || keyed || performance.now() - shown > 2000) return;
      if (tapped instanceof Node && b.closest('label')?.contains(tapped)) return;
      b.blur();
    };
    box(document.activeElement)?.blur();
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('keydown', key, true);
    document.addEventListener('focusin', focus, true);
    return () => {
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('focusin', focus, true);
    };
  });

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (busy) return;
    busy = true;
    error = await app.signIn(username, password);
    busy = false;
    if (!error) password = '';
  }
</script>

<main class="signin">
  <h1>{APP_NAME}</h1>
  <p class="lead">
    Welcome to the <i>Oar Else</i>
    <svg class="ship" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.5v12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
      <path d="M12.8 2.6l3 1.1-3 1.1z" />
      <path d="M11 5.5v7.6H5.2z" />
      <path d="M13 4.5c3.6 2.2 5.6 5.4 5.8 8.6H13z" />
      <path d="M2.8 15h18.4l-3.1 4H5.9z" />
      <path d="M2 21.6c1.7-1.2 3.3-1.2 5 0s3.3 1.2 5 0 3.3-1.2 5 0 3.3 1.2 5 0" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
    </svg>
  </p>
  <!-- The crew's flag, from David (THIRD_PARTY_NOTICES.md). -->
  <img class="flag" src={flag} width="760" height="507" alt="The Oar Else flag: crossed oars and waves around the words Oar Else, in purple, teal and red on black." />
  {#if app.handingOff}
    <p class="from" role="status">Signing you in from the old tracker…</p>
  {:else if app.fromOld}
    <p class="from" role="status">Welcome over from the old tracker. Sign in, and your saved stats come next.</p>
  {/if}

  <form bind:this={form} onsubmit={submit}>
    <label for="su-user">
      Username
      <input
        id="su-user"
        type="text"
        autocomplete="username"
        autocapitalize="none"
        autocorrect="off"
        spellcheck="false"
        maxlength={USERNAME_MAX}
        required
        bind:value={username}
      />
    </label>
    <label for="su-pass">
      Password
      <input
        id="su-pass"
        type="password"
        autocomplete="current-password"
        required
        bind:value={password}
      />
    </label>

    {#if error}<p class="err" role="alert">{error}</p>{/if}

    <button class="btn pri go" type="submit" disabled={busy}>
      {busy ? 'Signing in…' : 'Sign in'}
    </button>
  </form>
</main>

<style>
  .signin {
    max-width: 380px;
    margin: 0 auto;
    padding: 40px 16px 64px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  h1 {
    font: 700 34px/1.1 var(--disp);
    margin: 0;
  }
  .lead {
    margin: -6px 0 0;
    font: 600 20px/1.25 var(--disp);
    color: var(--ink-2);
  }
  .ship {
    width: 1.15em;
    height: 1.15em;
    vertical-align: -0.2em;
    margin-left: 0.15em;
    fill: currentColor;
    color: var(--accent);
  }
  .flag {
    display: block;
    width: 100%;
    height: auto;
    margin: 2px 0 4px;
    filter: drop-shadow(0 6px 14px rgb(0 0 0 / 0.35));
  }
  .from {
    margin: 0;
    font-weight: 600;
  }
  form {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 14px;
    color: var(--mute);
  }
  input {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 6px 10px;
    color: var(--ink);
    width: 100%;
    min-height: 44px;
    font-size: 16px;
  }
  .err {
    margin: 0;
    color: var(--bad);
    font-weight: 700;
  }
  .go {
    min-height: 44px;
    margin-top: 4px;
  }
</style>
