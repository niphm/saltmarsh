<script lang="ts">
  import type { CoinView } from '../lib/rules';

  let { view, onopen }: { view: CoinView; onopen: () => void } = $props();

  let face: HTMLSpanElement | undefined = $state();
  // Flip the coin when it gets spent (or an attack is made and it stays lit). The component is keyed
  // per actor, so switching actors never flips a coin.
  let last: CoinView['state'] | null = null;
  $effect(() => {
    const s = view.state;
    const changed = last !== null && s !== last;
    if (changed && (s === 'spent' || s === 'more') && face && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      face.animate([{ transform: 'rotateY(180deg) scale(1.15)' }, { transform: 'none' }], {
        duration: 450,
        easing: 'ease-out',
      });
    }
    last = s;
  });

  const [first, ...rest] = $derived(view.label.split(' '));
</script>

<button
  type="button"
  class="tok {view.state}"
  disabled={view.state === 'none'}
  aria-haspopup="dialog"
  aria-label="{view.label}: {view.sub}"
  onclick={onopen}
>
  <span class="coin" bind:this={face} aria-hidden="true">{view.letter}</span>
  <span class="txt" aria-hidden="true">
    <b>{first}{#if rest.length}<span class="xs">{' ' + rest.join(' ')}</span>{/if}</b>
    <small>{view.sub}</small>
  </span>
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
    box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.2);
    flex: none;
  }
  .txt b {
    display: block;
    line-height: 1.1;
  }
  .txt small {
    color: var(--mute);
    font-size: 13px;
  }
  .spent .coin {
    background: transparent;
    color: var(--mute);
    border: 2px dashed var(--line);
    box-shadow: none;
  }
  .spent .txt b {
    text-decoration: line-through;
    color: var(--mute);
  }
  .none {
    cursor: default;
    opacity: 0.4;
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
      width: 52px;
      align-items: center;
      text-align: center;
      padding: 0;
    }
    .coin {
      width: 36px;
      height: 36px;
      font-size: 20px;
    }
    .txt b {
      font-size: 11px;
      font-weight: 500;
    }
    .txt small {
      display: none;
    }
    .more .txt small {
      display: block;
      font-size: 10px;
      line-height: 1;
    }
  }
</style>
