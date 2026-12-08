<script lang="ts">
  import type { CoinView } from '../lib/rules';

  /** `mini`: the compact tracker's coin, just the disc (still a full-size tap target). */
  let { view, onopen, mini = false }: { view: CoinView; onopen: () => void; mini?: boolean } = $props();

  let face: HTMLSpanElement | undefined = $state();
  // Flip the coin when it gets spent (or an attack is made and it stays lit); a short pulse when it
  // comes back. The component is keyed per actor, so switching actors never animates a coin.
  let last: CoinView['state'] | null = null;
  $effect(() => {
    const s = view.state;
    const was = last;
    last = s;
    if (was === null || s === was || !face || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (s === 'spent' || s === 'more') {
      face.animate([{ transform: 'rotateY(180deg) scale(1.15)' }, { transform: 'none' }], { duration: 450, easing: 'ease-out' });
    } else if (s === 'lit' && was === 'spent') {
      face.animate([{ transform: 'scale(0.8)' }, { transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
    }
  });

  const [first, ...rest] = $derived(view.label.split(' '));
</script>

<button
  type="button"
  class="tok {view.state}"
  class:mini
  disabled={view.state === 'none'}
  aria-haspopup="dialog"
  aria-label="{view.label}: {view.sub}"
  onclick={onopen}
>
  <span class="coin" bind:this={face} aria-hidden="true">{view.letter}</span>
  {#if !mini}
    <span class="txt" aria-hidden="true">
      <b class="lbl">{first}{#if rest.length}<span class="xs">{' ' + rest.join(' ')}</span>{/if}</b>
      <b class="cap">{view.caption}</b>
      <small>{view.sub}</small>
    </span>
  {/if}
</button>

<style>
  .tok {
    background: none;
    border: 0;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 2px;
    text-align: left;
    color: inherit;
  }
  /* Available: a filled disc with a soft ring of the accent. */
  .coin {
    width: 52px;
    height: 52px;
    border-radius: 50%;
    border: 2px solid var(--accent);
    background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--accent) 70%, #fff), var(--accent));
    color: var(--accent-ink);
    font: 700 28px/1 var(--disp);
    display: grid;
    place-items: center;
    box-shadow:
      inset 0 -3px 0 rgba(0, 0, 0, 0.2),
      0 0 0 3px color-mix(in srgb, var(--accent) 30%, transparent);
    flex: none;
  }
  .txt b {
    display: block;
    line-height: 1.1;
  }
  .txt .cap {
    display: none;
  }
  .txt small {
    color: var(--mute);
    font-size: 13px;
  }
  /* Spent: hollow, with a dashed edge, the letter and label muted. */
  .spent .coin {
    background: transparent;
    color: var(--mute);
    border: 2px dashed var(--mute);
    box-shadow: none;
  }
  .spent .txt b {
    color: var(--mute);
  }
  .spent .txt .lbl {
    text-decoration: line-through;
  }
  /* No bonus actions to take: a dotted, unfilled coin with muted text (not faded, so it stays readable). */
  .none {
    cursor: default;
  }
  .none .coin {
    background: transparent;
    border: 2px dotted var(--line);
    color: var(--mute);
    box-shadow: none;
  }
  .none .txt b {
    color: var(--mute);
  }

  @media (max-width: 640px) {
    .tok {
      flex-direction: column;
      gap: 1px;
      width: 46px;
      align-items: center;
      text-align: center;
      padding: 0;
    }
    .coin {
      width: 36px;
      height: 36px;
      font-size: 20px;
    }
    /* One word under the coin: its name, or "Spent". */
    .txt .lbl {
      display: none;
    }
    .txt .cap {
      display: block;
      font-size: 12px;
      font-weight: 500;
    }
    .spent .txt .cap {
      font-weight: 700;
    }
    .txt small {
      display: none;
    }
    .more .txt small {
      display: block;
      font-size: 12px;
      line-height: 1;
    }
  }

  /* Compact tracker: a smaller disc in a 44px tap target. */
  .tok.mini {
    width: 44px;
    height: 44px;
    padding: 0;
    justify-content: center;
    align-items: center;
  }
  .tok.mini .coin {
    width: 30px;
    height: 30px;
    font-size: 17px;
    box-shadow:
      inset 0 -2px 0 rgba(0, 0, 0, 0.2),
      0 0 0 2px color-mix(in srgb, var(--accent) 30%, transparent);
  }
  .tok.mini.spent .coin,
  .tok.mini.none .coin {
    box-shadow: none;
  }
</style>
