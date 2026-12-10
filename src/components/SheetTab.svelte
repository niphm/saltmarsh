<script lang="ts">
  import { onDestroy } from 'svelte';
  import { app } from '../lib/state/app.svelte';
  import { MAX_LEVEL, sheetView, TODO_BUTTON } from '../lib/rules';
  import Empty from './Empty.svelte';
  import Row from './Row.svelte';

  const c = $derived(app.current);
  const v = $derived(sheetView(c));

  // Notes save as you type (after a short pause) and when the box loses focus, so nothing is lost if the
  // phone locks mid-sentence.
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: string | null = null;
  function flush() {
    clearTimeout(timer);
    if (pending !== null) app.setNotes(pending);
    pending = null;
  }
  function typed(e: Event & { currentTarget: HTMLTextAreaElement }) {
    pending = e.currentTarget.value;
    clearTimeout(timer);
    timer = setTimeout(flush, 600);
  }
  onDestroy(flush);

  let file: HTMLInputElement | undefined = $state();
  function picked(e: Event & { currentTarget: HTMLInputElement }) {
    const f = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (f) void app.openOldBackup(f);
  }
</script>

<div class="sec">
  <h2>
    Level {c.level}
    {#if c.level < MAX_LEVEL}<button class="btn sm hit" type="button" onclick={() => app.openLevelUp()}>Level up</button>{/if}
  </h2>
  {#if c.todo.length}
    <ul class="todo" aria-label="To do after levelling up">
      {#each c.todo as t (t.id)}
        <li>
          <span><small class="meta">Level {t.level}:</small> {t.text}</span>
          <span class="tb">
            {#if t.form}<button class="btn sm hit" type="button" onclick={() => app.openTodo(t)}>{TODO_BUTTON[t.form]}</button>{/if}
            <button class="btn sm pri hit" type="button" aria-label="Done: {t.text}" onclick={() => app.doneTodo(t.id)}>Done</button>
          </span>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<div class="sec">
  <h2>Abilities</h2>
  <div class="grid6">
    {#each v.abilities as a (a.key)}
      <div class="ab">
        <span aria-hidden="true">{a.key}</span><span class="visually-hidden">{a.name}</span>
        <b>{a.mod}</b>
        <small><span class="visually-hidden">score </span>{a.score}</small>
      </div>
    {/each}
  </div>
</div>

{#snippet hint(text: string)}
  {#if app.edit}<span class="hint">({text})</span>{/if}
{/snippet}

{#snippet skillState(s: { proficient: boolean; expertise: boolean })}
  {#if s.expertise}<span class="visually-hidden"> (expertise)</span>{:else if s.proficient}<span class="visually-hidden">
      (proficient)</span
    >{/if}
{/snippet}

<div class="two">
  <div class="sec">
    <h2>Saving throws {@render hint('tap to mark proficient')}</h2>
    <ul class="list">
      {#each v.saves as s (s.key)}
        <li>
          {#if app.edit}
            <button type="button" class="li" class:on={s.proficient} aria-pressed={s.proficient} onclick={() => app.toggleSave(s.key)}>
              <i aria-hidden="true"></i>{s.name}<b>{s.bonus}</b>
            </button>
          {:else}
            <div class="li" class:on={s.proficient}>
              <i aria-hidden="true"></i>{s.name}{#if s.proficient}<span class="visually-hidden"> (proficient)</span>{/if}<b>{s.bonus}</b>
            </div>
          {/if}
        </li>
      {/each}
    </ul>
  </div>
  <div class="sec">
    <h2>Skills {@render hint('tap for proficient, again for Expertise')}</h2>
    <ul class="list sk">
      {#each v.skills as s (s.name)}
        <li>
          {#if app.edit}
            <button type="button" class="li" class:on={s.proficient} class:exp={s.expertise} onclick={() => app.toggleSkill(s.name)}>
              <i aria-hidden="true"></i>{s.name}<span class="meta">{s.ability}</span>{@render skillState(s)}<b>{s.bonus}</b>
            </button>
          {:else}
            <div class="li" class:on={s.proficient} class:exp={s.expertise}>
              <i aria-hidden="true"></i>{s.name}<span class="meta">{s.ability}</span>{@render skillState(s)}<b>{s.bonus}</b>
            </div>
          {/if}
        </li>
      {/each}
    </ul>
  </div>
</div>

<div class="sec">
  <h2>
    Features and traits
    {#if app.edit}<button class="btn sm hit" type="button" onclick={() => app.openEdit({ kind: 'feature' })}>Add feature</button>{/if}
  </h2>
  <div class="rows">
    {#each v.features as f (f.id)}
      <Row desc={f.desc}>
        {#snippet summary()}<b>{f.name}</b>{/snippet}
        {#snippet actions()}
          {#if app.edit}
            <button class="btn sm ghost hit" type="button" aria-label="Edit {f.name}" onclick={() => app.openEdit({ kind: 'feature', id: f.id })}
              >Edit</button
            >
          {/if}
        {/snippet}
      </Row>
    {:else}
      <Empty icon="scroll" text="No features yet." />
    {/each}
  </div>
</div>

<div class="sec">
  <h2><label for="notes">Notes</label></h2>
  <textarea id="notes" class="notes" value={c.notes} oninput={typed} onchange={flush}></textarea>
</div>

<div class="sec">
  <h2>How-to videos</h2>
  <div class="acct">
    <button class="btn" type="button" onclick={() => app.openVideos()}>How-to videos</button>
  </div>
</div>

<div class="sec">
  <h2>Old tracker</h2>
  <p class="meta old">
    Bring over hit points, used abilities and slots, coins, items and journal entries from the old character pages.
    {app.oldFound ? 'This device has them.' : 'This device has none: use a backup file from the old Data page.'}
  </p>
  <div class="acct">
    {#if app.oldFound}
      <button class="btn" type="button" onclick={() => app.openOldImport()}>Bring over from this device</button>
    {/if}
    <button class="btn" type="button" onclick={() => file?.click()}>Use a backup file</button>
    <input bind:this={file} class="visually-hidden" type="file" accept=".json,application/json" tabindex="-1" aria-hidden="true" onchange={picked} />
  </div>
</div>

{#if app.account}
  <div class="sec">
    <h2>Account</h2>
    <div class="acct">
      <span>Signed in as <b>{app.account.username}</b></span>
      <button class="btn" type="button" onclick={() => void app.signOut()}>Sign out</button>
    </div>
  </div>
{/if}

{#if app.edit}
  <div class="sec">
    <h2>Danger zone</h2>
    <button class="btn danger" type="button" onclick={() => app.deleteCharacter()}>Delete {c.name}</button>
  </div>
{/if}

<style>
  .todo {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .todo li {
    display: flex;
    align-items: center;
    gap: 8px 12px;
    background: var(--panel);
    border: 1px solid var(--line);
    border-left: 3px solid var(--accent);
    border-radius: 8px;
    padding: 6px 8px 6px 10px;
  }
  .todo li > span:first-child {
    flex: 1;
  }
  .tb {
    display: flex;
    gap: 6px;
    flex: none;
  }
  .old {
    margin: 0 0 8px;
  }
  .acct {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 12px;
    align-items: center;
  }
  .acct .btn {
    min-height: 44px;
  }
  .grid6 {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 8px;
  }
  .ab {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 8px 4px;
    text-align: center;
    position: relative;
  }
  .ab b {
    font: 700 26px/1 var(--disp);
    display: block;
  }
  .ab span {
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--mute);
  }
  .ab small {
    color: var(--mute);
  }
  .two {
    display: grid;
    grid-template-columns: 1fr 2fr;
    gap: 14px;
  }
  .list {
    display: grid;
    gap: 2px;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .list.sk {
    grid-template-columns: 1fr 1fr;
    column-gap: 14px;
  }
  .li {
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 3px 4px;
    position: relative;
  }
  /* In edit mode each line is a toggle button that looks the same, with a finger-sized hit area. */
  button.li {
    width: 100%;
    background: none;
    border: 0;
    border-radius: 6px;
    text-align: left;
    cursor: pointer;
    min-height: 32px;
  }
  button.li:hover {
    background: var(--panel);
  }
  .hint {
    text-transform: none;
    letter-spacing: 0;
    font-weight: 400;
  }
  .li i {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    border: 2px solid var(--mute);
    flex: none;
  }
  .li.on i {
    background: var(--accent);
    border-color: var(--accent);
  }
  /* Expertise: the filled dot gets a second ring. */
  .li.exp i {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .li .meta {
    font-size: 13px;
  }
  .li b {
    margin-left: auto;
    font-variant-numeric: tabular-nums;
  }
  label {
    cursor: text;
  }
  .notes {
    width: 100%;
    min-height: 120px;
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 10px;
    resize: vertical;
  }
  @media (max-width: 640px) {
    button.li {
      min-height: 44px;
    }
    .grid6 {
      grid-template-columns: repeat(3, 1fr);
    }
    .todo li {
      flex-wrap: wrap;
    }
    .tb {
      margin-left: auto;
    }
    .two {
      grid-template-columns: 1fr;
    }
  }
</style>
