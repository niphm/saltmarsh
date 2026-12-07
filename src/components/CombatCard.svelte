<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import { COINS, actors, coinView, effectLabel, movementView, roundLogText, roundTitle } from '../lib/rules';
  import Coin from './Coin.svelte';

  const c = $derived(app.current);
  const a = $derived(app.actor);
  const pet = $derived(a.companion);
  const list = $derived(actors(c));
  const coins = $derived(COINS.map((k) => coinView(c, a.id, k)));
  const mv = $derived(movementView(a));
</script>

<section class="trk" class:petturn={!!pet} aria-label="Combat">
  <div class="card">
    {#if pet}
      <h1 class="who">
        Companion turn: {pet.name}
        <span class="who-more">· {pet.kind || 'Companion'} · {pet.hp.cur}/{pet.hp.max} HP · Armor {pet.ac}</span>
      </h1>
    {/if}
    <div class="grid">
    <span class="round">{roundTitle(c)}</span>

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
</section>

<style>
  .trk {
    position: sticky;
    top: 0;
    z-index: 5;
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
  .round {
    grid-area: round;
    font: 700 24px/1 var(--disp);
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
    .coins {
      gap: 6px 12px;
    }
    .mv {
      max-width: none;
      gap: 5px;
    }
    .rlog {
      display: none;
    }
  }
</style>
