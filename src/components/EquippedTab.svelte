<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { bodyChoices, bodyView } from '../lib/rules';
  import Empty from './Empty.svelte';
  import Row from './Row.svelte';

  const c = $derived(app.current);
  const v = $derived(bodyView(c));
  const body = $derived(bodyChoices(c));
</script>

<div class="sec">
  <h2>Equipped on {c.name}</h2>
  <div class="meta hint">Tap a spot to equip, swap or remove gear.</div>
  {#if app.edit}
    <div class="switches">
      <span class="seg" role="group" aria-label="Body">
        {#each body.sex as o (o.value)}
          <button type="button" aria-pressed={o.on} onclick={() => app.setBodySex(o.value)}>{o.label}</button>
        {/each}
      </span>
      <span class="seg" role="group" aria-label="Size category">
        {#each body.size as o (o.value)}
          <button type="button" aria-pressed={o.on} onclick={() => app.setBodySize(o.value)}>{o.label}</button>
        {/each}
      </span>
    </div>
  {/if}
  <div class="dollwrap">
    <div class="doll">
      <svg viewBox="0 0 720 600" aria-hidden="true">
        <g transform={v.transform}>
          {#each v.paths as d, i (i)}<path class="fig" vector-effect="non-scaling-stroke" {d} />{/each}
        </g>
        {#each v.spots as s (s.key)}
          <path class="ln" class:on={!!s.item} d="M{s.line.x1} {s.line.y1}L{s.line.x2} {s.line.y2}" />
        {/each}
        {#each v.spots as s (s.key)}
          <circle class="dot" class:on={!!s.item} cx={s.line.x2} cy={s.line.y2} r="5" />
        {/each}
      </svg>
      {#each v.spots as s (s.key)}
        <button
          type="button"
          class="slotc"
          class:on={!!s.item}
          class:r={s.side === 'R'}
          style:top="{s.top}%"
          onclick={() => app.pickSpot(s.key)}
        >
          <span>{s.label}</span>{#if s.item}<b>{s.item}</b>{:else}<b
              ><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2v8M2 6h8" /></svg>Empty</b
            >{/if}
        </button>
      {/each}
    </div>
  </div>
</div>

<div class="sec">
  <h2>Equipped, no body spot</h2>
  <div class="rows">
    {#each v.other as x (x.id)}
      <Row desc={x.desc}>
        {#snippet summary()}<b>{x.name}</b>{/snippet}
        {#snippet actions()}
          <button class="btn sm hit" type="button" aria-label="Unequip {x.name}" onclick={() => app.toggleEquip(x.id)}>Unequip</button>
        {/snippet}
      </Row>
    {:else}
      <Empty icon="gem" text="Nothing yet." hint="Gear equipped without a body spot shows up here." />
    {/each}
  </div>
</div>

<style>
  .hint {
    margin-bottom: 8px;
  }
  .switches {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 10px;
  }
  .seg button {
    min-height: 44px;
  }
  /* On a phone the figure scrolls sideways rather than shrinking. */
  .dollwrap {
    overflow-x: auto;
  }
  .doll {
    position: relative;
    aspect-ratio: 6 / 5;
    min-width: 520px;
    max-width: 780px;
    margin: 0 auto;
  }
  .doll > svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .fig {
    fill: var(--panel);
    stroke: var(--mute);
    stroke-width: 2.5;
    stroke-linejoin: round;
  }
  .ln {
    stroke: var(--line);
    stroke-width: 1.5;
    fill: none;
  }
  .ln.on {
    stroke: var(--accent);
  }
  .dot {
    fill: var(--bg);
    stroke: var(--mute);
    stroke-width: 2;
  }
  .dot.on {
    fill: var(--accent);
    stroke: var(--accent);
  }
  .slotc {
    position: absolute;
    left: 0;
    width: 29%;
    transform: translateY(-50%);
    background: var(--panel);
    border: 1px dashed var(--line);
    border-radius: 8px;
    padding: 4px 10px;
    text-align: left;
    cursor: pointer;
    line-height: 1.2;
    min-height: 44px;
  }
  .slotc.r {
    left: auto;
    right: 0;
  }
  .slotc:hover {
    border-color: var(--accent);
  }
  .slotc.on {
    border: 1px solid var(--accent);
  }
  .slotc span {
    display: block;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--mute);
  }
  .slotc b {
    display: block;
    font-size: 15px;
    overflow-wrap: anywhere;
  }
  /* An empty spot: the same quiet placeholder look as empty lists, with a plus to say tap to fill it. */
  .slotc:not(.on) b {
    font-weight: 400;
    color: var(--mute);
  }
  .slotc svg {
    width: 11px;
    height: 11px;
    margin-right: 5px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
  }
</style>
