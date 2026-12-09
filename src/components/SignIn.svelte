<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { ACCOUNT_HELP, APP_NAME } from '../lib/config';
  import { USERNAME_MAX } from '../lib/cloud/account';

  let username = $state(app.account?.username ?? '');
  let password = $state('');
  let error = $state('');
  let busy = $state(false);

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
  <p class="lead">Your characters, saved to your account and on this device, so they work at the table without signal.</p>
  {#if app.handingOff}
    <p class="from" role="status">Signing you in from the old tracker…</p>
  {:else if app.fromOld}
    <p class="from" role="status">Welcome over from the old tracker. Sign in, and your saved stats come next.</p>
  {/if}

  <form onsubmit={submit}>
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

  <p class="help">{ACCOUNT_HELP}</p>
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
    margin: 0;
    color: var(--mute);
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
  .help {
    margin: 0;
    font-size: 14px;
    color: var(--mute);
  }
</style>
