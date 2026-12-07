<script lang="ts">
  import { onDestroy } from 'svelte';
  import { app } from '../lib/state/app.svelte';
  import { sheetView } from '../lib/rules';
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
</script>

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

<div class="two">
  <div class="sec">
    <h2>Saving throws</h2>
    <ul class="list">
      {#each v.saves as s (s.key)}
        <li class="li" class:on={s.proficient}>
          <i aria-hidden="true"></i>{s.name}{#if s.proficient}<span class="visually-hidden"> (proficient)</span>{/if}<b>{s.bonus}</b>
        </li>
      {/each}
    </ul>
  </div>
  <div class="sec">
    <h2>Skills</h2>
    <ul class="list sk">
      {#each v.skills as s (s.name)}
        <li class="li" class:on={s.proficient}>
          <i aria-hidden="true"></i>{s.name}<span class="meta">{s.ability}</span>{#if s.proficient}<span class="visually-hidden">
              (proficient)</span
            >{/if}<b>{s.bonus}</b>
        </li>
      {/each}
    </ul>
  </div>
</div>

<div class="sec">
  <h2>Features and traits</h2>
  <div class="rows">
    {#each v.features as f (f.id)}
      <Row desc={f.desc}>
        {#snippet summary()}<b>{f.name}</b>{/snippet}
        {#snippet actions()}{/snippet}
      </Row>
    {:else}
      <div class="empty">No features yet.</div>
    {/each}
  </div>
</div>

<div class="sec">
  <h2><label for="notes">Notes</label></h2>
  <textarea id="notes" class="notes" value={c.notes} oninput={typed} onchange={flush}></textarea>
</div>

<style>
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
    .grid6 {
      grid-template-columns: repeat(3, 1fr);
    }
    .two {
      grid-template-columns: 1fr;
    }
  }
</style>
