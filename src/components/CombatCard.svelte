<script lang="ts">
  import { tick } from 'svelte';
  import { app } from '../lib/state/app.svelte';
  import { loadTrackerClosed, saveTrackerClosed } from '../lib/state/storage';
  import {
    COINS,
    actors,
    coinView,
    effectLabel,
    movementView,
    roundLogText,
    roundTitle,
    trackerChoiceAt,
    trackerMode,
    trackerToggle,
    type TrackerChoice,
  } from '../lib/rules';
  import Coin from './Coin.svelte';

  const c = $derived(app.current);
  const a = $derived(app.actor);
  const pet = $derived(a.companion);
  const list = $derived(actors(c));
  const coins = $derived(COINS.map((k) => coinView(c, a.id, k)));
  const mv = $derived(movementView(a));

  /* Full or compact: see trackerMode. Closing by hand is remembered on this device. */
  let scrolledPast = $state(false);
  let choice = $state<TrackerChoice>(loadTrackerClosed() ? 'closed' : null);
  const mode = $derived(trackerMode(scrolledPast, choice, !!pet));

  let sentinel: HTMLDivElement | undefined = $state();
  let section: HTMLElement | undefined = $state();
  let pinned: HTMLDivElement | undefined = $state();

  // Scrolled past: the line just above the tracker has gone off the top of the screen.
  $effect(() => {
    if (!sentinel) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e) return;
      scrolledPast = e.boundingClientRect.bottom <= 0;
      choice = trackerChoiceAt(scrolledPast, choice);
    });
    io.observe(sentinel);
    return () => io.disconnect();
  });

  // Whatever sticks to the top of the screen, the browser keeps focused controls out from under it.
  $effect(() => {
    const el = mode.pinned ? pinned : mode.sticky ? section : undefined;
    if (!el) return;
    const root = document.documentElement;
    const ro = new ResizeObserver(() => (root.style.scrollPaddingTop = `${el.offsetHeight + 8}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.scrollPaddingTop = '';
    };
  });

  /** Open or close by hand. While scrolled, the page under the tracker stays where it was. */
  async function toggle(e: MouseEvent) {
    const next = trackerToggle(mode);
    const below = section?.nextElementSibling;
    const before = below?.getBoundingClientRect().top;
    const hadFocus = document.activeElement === e.currentTarget;
    choice = next;
    saveTrackerClosed(next === 'closed');
    await tick();
    if (scrolledPast && below && before !== undefined) {
      const shift = below.getBoundingClientRect().top - before;
      if (shift) window.scrollBy(0, shift);
    }
    if (hadFocus) section?.querySelector<HTMLButtonElement>('.rtog')?.focus({ preventScroll: true });
  }
</script>

{#snippet roundToggle(open: boolean)}
  <button type="button" class="rtog" aria-expanded={open} aria-label="{roundTitle(c)}, full combat tracker" onclick={toggle}>
    <span class="round">{roundTitle(c)}</span>
    <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
  </button>
{/snippet}

{#snippet compactBar()}
  <div class="card mini">
    {@render roundToggle(false)}
    <div class="coins">
      {#each coins as v (a.id + v.key)}
        <Coin view={v} mini onopen={() => app.openCoin(v.key)} />
      {/each}
    </div>
    <span class="mvmini"><b>{mv.short}</b><small aria-hidden="true">left</small><span class="visually-hidden"> of movement left</span></span>
  </div>
{/snippet}

<div class="sentinel" bind:this={sentinel} aria-hidden="true"></div>

<!-- Scrolled past in automatic mode: the full tracker stays in the page and this bar sits at the top,
     covering the tracker as it scrolls away underneath. -->
{#if mode.pinned}
  <div class="pin">
    <div class="pin-in" role="region" aria-label="Combat, compact" bind:this={pinned}>
      {@render compactBar()}
    </div>
  </div>
{/if}

<section class="trk" class:sticky={mode.sticky} class:petturn={!!pet} aria-label="Combat" bind:this={section}>
  {#if mode.compact}
    {@render compactBar()}
  {:else}
    <div class="card">
      {#if pet}
        <h1 class="who">
          Companion turn: {pet.name}
          <span class="who-more">· {pet.kind || 'Companion'} · {pet.hp.cur}/{pet.hp.max} HP · Armor {pet.ac}</span>
        </h1>
      {/if}
      <div class="grid">
        {#if pet}
          <span class="round head">{roundTitle(c)}</span>
        {:else}
          <div class="head">{@render roundToggle(true)}</div>
        {/if}

        {#if list.length > 1}
          <div class="seg actors" role="group" aria-label="Whose turn">
            {#each list as x (x.id)}
              <button type="button" class="hit" aria-pressed={x.id === a.id} onclick={() => app.setActor(x.id)}>{x.name}</button>
            {/each}
          </div>
        {/if}

        <div class="coins">
          {#each coins as v (a.id + v.key)}
            <Coin view={v} onopen={() => app.openCoin(v.key)} />
          {/each}
        </div>

        <div class="rbtns">
          {#if c.round}
            <button class="btn pri hit" type="button" onclick={() => app.nextRound()}>Next round</button>
            <button class="btn sm ghost hit" type="button" aria-label="End combat" onclick={() => app.endCombat()}
              >End<span class="xs">{' '}combat</span></button
            >
          {:else}
            <button class="btn pri hit" type="button" onclick={() => app.nextRound()}>Start combat</button>
          {/if}
        </div>

        <div class="mv">
          <button class="btn sm hit" type="button" disabled={!mv.canSpend} aria-label="Move 5 ft" onclick={() => app.move(5)}>− 5 ft</button>
          <div class="bar mvbar" role="img" aria-label={mv.label}>
            <i style:width="{mv.percent}%"></i>
            <em>{mv.label}</em>
          </div>
          <button class="btn sm hit" type="button" disabled={!mv.canTakeBack} aria-label="Take back 5 ft" onclick={() => app.move(-5)}>+ 5 ft</button>
        </div>

        {#if !pet && c.effects.length}
          <div class="fx">
            <span class="fxlabel">Active</span>
            {#each c.effects as e (e.id)}
              <span class="chip" class:conc={e.conc}>
                {effectLabel(e)}
                <button class="x hit" type="button" aria-label="End {e.name}" onclick={() => app.endEffect(e.id)}>×</button>
              </span>
            {/each}
          </div>
        {/if}

        <div class="rlog">{roundLogText(c)}</div>
      </div>
    </div>
  {/if}
</section>

<style>
  /* Zero-height markers in the page's 12px column gap: the negative margins keep the spacing as it was. */
  .sentinel {
    height: 1px;
    margin-bottom: -13px;
  }
  .trk {
    position: relative;
    z-index: 5;
    background: var(--bg);
    padding: 6px 0;
  }
  .trk.sticky {
    position: sticky;
    top: 0;
  }
  .pin {
    position: sticky;
    top: 0;
    z-index: 6;
    height: 0;
    margin-bottom: -12px;
  }
  .pin-in {
    background: var(--bg);
    padding: 6px 0;
  }
  .card {
    background: var(--panel);
    border: 1px solid var(--accent);
    border-radius: 10px;
    padding: 10px 14px;
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.25);
  }
  /* The Active row and round log are auto-placed full-width rows, so they take no space when absent. */
  .grid {
    display: grid;
    grid-template-columns: auto auto 1fr auto;
    grid-template-areas:
      'round seg . btns'
      'coins coins mv mv';
    align-items: center;
    gap: 8px 10px;
  }
  .fx,
  .rlog {
    grid-column: 1 / -1;
  }

  /* Companion turn: the card takes the theme's companion color and joins the docked card below. */
  .petturn {
    padding-bottom: 0;
  }
  .petturn .card {
    --accent: var(--pet);
    --accent-ink: var(--pet-ink);
    background: color-mix(in srgb, var(--pet) 12%, var(--panel));
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
    box-shadow: none;
  }
  .who {
    margin: 0 0 6px;
    font-family: var(--body);
    line-height: 1.4;
    font-size: 14px;
    font-weight: 700;
    color: var(--pet);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .head {
    grid-area: round;
  }
  .round {
    font: 700 24px/1 var(--disp);
  }

  /* The round title opens and closes the tracker; the chevron says which way. */
  .rtog {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    padding: 0 4px 0 0;
    background: none;
    border: 0;
    color: inherit;
    cursor: pointer;
    text-align: left;
  }
  .chev {
    width: 20px;
    height: 20px;
    flex: none;
    fill: none;
    stroke: var(--mute);
    stroke-width: 2.5;
    stroke-linecap: round;
    stroke-linejoin: round;
    transition: transform 0.2s;
  }
  .rtog[aria-expanded='true'] .chev {
    transform: rotate(180deg);
  }
  .rtog:hover .chev {
    stroke: var(--accent);
  }

  /* As wide as its buttons, as in the prototype (the grid column is wider on desktop). */
  .actors {
    grid-area: seg;
    justify-self: start;
  }
  .coins {
    grid-area: coins;
    display: flex;
    flex-wrap: wrap;
    gap: 10px 18px;
    align-items: center;
  }
  .rbtns {
    grid-area: btns;
    display: flex;
    gap: 8px;
    align-items: center;
    justify-self: end;
  }
  .mv {
    grid-area: mv;
    display: flex;
    align-items: center;
    gap: 6px;
    justify-self: end;
    width: 100%;
    max-width: 420px;
  }
  .mvbar {
    flex: 1;
    min-width: 110px;
    height: 24px;
    border-radius: 12px;
  }
  .mvbar i {
    background: var(--accent);
    opacity: 0.55;
    transition: width 0.2s;
  }
  .fx {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }
  .fxlabel {
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--mute);
  }
  .rlog {
    font-size: 14px;
    color: var(--mute);
  }

  /* Compact: one short row of round, coins and movement. */
  .mini {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 2px 12px 2px 10px;
  }
  .mini .round {
    font-size: 18px;
    line-height: 1.1;
  }
  .mini .coins {
    flex: none;
    flex-wrap: nowrap;
    gap: 0;
  }
  .mvmini {
    margin-left: auto;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    line-height: 1.1;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .mvmini small {
    color: var(--mute);
    font-size: 12px;
  }

  @media (max-width: 640px) {
    .card {
      padding: 8px 10px;
    }
    .grid {
      gap: 6px 8px;
      grid-template-columns: 1fr auto;
      grid-template-areas:
        'round seg'
        'coins btns'
        'mv mv';
    }
    .who-more {
      display: none;
    }
    .round {
      font-size: 19px;
    }
    .actors {
      font-size: 14px;
      justify-self: end;
    }
    .actors button {
      padding: 3px 9px;
    }
    /* Three coins on one row beside the round buttons, down to a 360px phone. */
    .coins {
      gap: 6px;
    }
    .mv {
      max-width: none;
      gap: 5px;
    }
    .rlog {
      display: none;
    }
    .mini {
      gap: 4px;
      padding: 2px 10px 2px 8px;
    }
    /* "Out of combat" may wrap to two lines rather than squeeze the coins. */
    .mini .rtog {
      min-width: 0;
      flex: 0 1 auto;
    }
    .mini .round {
      font-size: 16px;
    }
  }
</style>
