<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { COMPANION_HP_STEPS, COST_LABEL, hpBand, hpPercent } from '../lib/rules';
  import type { Companion } from '../lib/model/types';
  import Empty from './Empty.svelte';
  import Row from './Row.svelte';
  import Portrait from './Portrait.svelte';

  let { p, docked = false }: { p: Companion; docked?: boolean } = $props();
</script>

<article class="pet" class:docked aria-label={p.name}>
  <div class="pethead">
    <Portrait src={p.portrait} name={p.name} target={p.id} kind="companion" />
    <div>
      <h3>{p.name}</h3>
      <div class="meta">{p.kind || 'Companion'}</div>
    </div>
    <div class="stat"><b>{p.ac}</b><span>Armor</span></div>
    <div class="stat"><b>{p.speed}</b><span>Speed</span></div>
    <span class="sp"></span>
    {#if !docked}
      <button class="btn sm hit" type="button" onclick={() => app.setActor(p.id)}>Show turn</button>
    {/if}
    {#if app.edit}
      <button class="btn sm ghost hit" type="button" aria-label="Edit {p.name}" onclick={() => app.openEdit({ kind: 'companion', id: p.id })}
        >Edit</button
      >
    {/if}
  </div>

  <div class="hp">
    <div class="bar hpbar" class:down={hpBand(p.hp.cur, p.hp.max) === 'down'} role="img" aria-label="Hit points {p.hp.cur} of {p.hp.max}">
      <i class={hpBand(p.hp.cur, p.hp.max)} style:width="{hpPercent(p.hp.cur, p.hp.max)}%"></i>
      <em>{p.hp.cur} / {p.hp.max} HP</em>
    </div>
    {#each COMPANION_HP_STEPS as n (n)}
      <button
        class="btn sm hit"
        type="button"
        aria-label="{n > 0 ? 'Heal' : 'Damage'} {Math.abs(n)}"
        onclick={() => app.adjustCompanionHp(p.id, n)}>{n > 0 ? `+${n}` : `−${-n}`}</button
      >
    {/each}
  </div>

  {#if p.desc}<div class="desc">{p.desc}</div>{/if}

  <div class="sec">
    <h2>
      {p.name}'s actions
      {#if app.edit}
        <button class="btn sm hit" type="button" onclick={() => app.openEdit({ kind: 'companionAction', companionId: p.id })}>Add action</button>
      {/if}
    </h2>
    <div class="rows">
      {#each p.actions as x (x.id)}
        <Row desc={x.desc}>
          {#snippet summary()}
            <b>{x.name}</b><span class="tag">{COST_LABEL[x.cost]}</span><span class="meta">{x.detail}</span>
          {/snippet}
          {#snippet actions()}
            <button class="btn pri sm hit" type="button" aria-label="Use {x.name}" onclick={() => app.useCompanionAction(p.id, x.id)}>Use</button>
            {#if app.edit}
              <button
                class="btn sm ghost hit"
                type="button"
                aria-label="Edit {x.name}"
                onclick={() => app.openEdit({ kind: 'companionAction', companionId: p.id, id: x.id })}>Edit</button
              >
            {/if}
          {/snippet}
        </Row>
      {:else}
        <Empty text="No actions yet." />
      {/each}
    </div>
  </div>
</article>

<style>
  .pet {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  /* Docked under the combat card on a companion's turn: one continuous frame in the companion color. */
  .docked {
    --accent: var(--pet);
    --accent-ink: var(--pet-ink);
    border: 1px solid var(--pet);
    border-top: 0;
    border-radius: 0 0 10px 10px;
    background: color-mix(in srgb, var(--pet) 6%, var(--panel));
  }
  .pethead {
    display: flex;
    gap: 12px;
    align-items: center;
    flex-wrap: wrap;
  }
  h3 {
    font: 700 26px/1 var(--disp);
    margin: 0;
  }
  .sp {
    flex: 1;
  }
  .hp {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  .hpbar {
    flex: 1 1 180px;
    min-width: 140px;
  }
  .desc {
    margin: 0;
  }
  /* Phone: bar full width, its four buttons in one row beneath (as the spec lays out hit points). */
  @media (max-width: 640px) {
    .hpbar {
      flex-basis: 100%;
    }
    .hp .btn {
      flex: 1 1 0;
      padding: 6px 8px;
      font-size: 16px;
    }
  }
</style>
