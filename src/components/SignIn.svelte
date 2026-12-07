<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { APP_NAME, PASSWORD_HELP } from '../lib/config';
  import { PASSWORD_MIN, USERNAME_MAX, USERNAME_MIN } from '../lib/cloud/account';

  let isNew = $state(false);
  let username = $state(app.account?.username ?? '');
  let password = $state('');
  let error = $state('');
  let busy = $state(false);

  function setMode(next: boolean) {
    isNew = next;
    error = '';
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (busy) return;
    busy = true;
    error = await app.signIn(username, password, isNew);
    busy = false;
    if (!error) password = '';
  }
</script>

<main class="signin">
  <h1>{APP_NAME}</h1>
  <p class="lead">Your characters, saved to your account and on this device, so they work at the table without signal.</p>

  <div class="seg" role="group" aria-label="Sign in or create an account">
    <button type="button" aria-pressed={!isNew} onclick={() => setMode(false)}>Sign in</button>
    <button type="button" aria-pressed={isNew} onclick={() => setMode(true)}>Create account</button>
  </div>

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
        aria-describedby={isNew ? 'su-user-hint' : undefined}
        bind:value={username}
      />
    </label>
    {#if isNew}
      <p class="hint" id="su-user-hint">
        {USERNAME_MIN} to {USERNAME_MAX} letters, numbers, dots, dashes or underscores. Not an email address.
      </p>
    {/if}
    <label for="su-pass">
      Password
      <input
        id="su-pass"
        type="password"
        autocomplete={isNew ? 'new-password' : 'current-password'}
        minlength={isNew ? PASSWORD_MIN : undefined}
        required
        aria-describedby={isNew ? 'su-pass-hint' : undefined}
        bind:value={password}
      />
    </label>
    {#if isNew}<p class="hint" id="su-pass-hint">At least {PASSWORD_MIN} characters.</p>{/if}

    {#if error}<p class="err" role="alert">{error}</p>{/if}

    <button class="btn pri go" type="submit" disabled={busy}>
      {busy ? (isNew ? 'Creating account…' : 'Signing in…') : isNew ? 'Create account' : 'Sign in'}
    </button>
  </form>

  <p class="help">{PASSWORD_HELP}</p>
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
  .seg {
    flex-wrap: nowrap;
  }
  .seg button {
    flex: 1;
    min-height: 44px;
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
  .hint {
    margin: -4px 0 0;
    font-size: 14px;
    color: var(--mute);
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
