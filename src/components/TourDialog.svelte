<script lang="ts">
  import { untrack } from 'svelte';
  import { app, type Dialog } from '../lib/state/app.svelte';
  import { tourJumps } from '../lib/rules';
  import TOUR from '../lib/data/tour.json';
  import Modal from './Modal.svelte';

  /** The tour: a captioned video recorded by scripts/record-tour.mjs, served with the app. */
  let { d: live }: { d: Extract<Dialog, { kind: 'tour' }> } = $props();
  const d = untrack(() => live);
  const base = import.meta.env.BASE_URL;
  const jumps = tourJumps(TOUR);
  let video = $state<HTMLVideoElement>();

  /** Jump the video to a part, and play from there. */
  function jump(at: number): void {
    if (!video) return;
    video.currentTime = at;
    void video.play().catch(() => {});
    video.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
</script>

<Modal title="The tour" onclose={() => app.closeDialog(d)}>
  <!-- The captions are in the picture; the same words are listed below for screen readers, searching and jumping. -->
  <video
    bind:this={video}
    class="vid"
    controls
    playsinline
    muted
    autoplay
    preload="metadata"
    poster="{base}tour/poster.jpg"
    src="{base}tour/tour.mp4"
    aria-describedby="tour-words"
  >
    <a href="{base}tour/tour.mp4">Open the tour video</a>
  </video>
  <details open>
    <summary>Jump to a part</summary>
    <ol id="tour-words">
      {#each jumps as j (j.id)}
        <li class:chapter={j.chapter}>
          <button class="jump" type="button" onclick={() => jump(j.at)}>
            <span class="t">{j.time}</span>
            <span class="w">
              <span><b>{j.title}</b>{#if j.isNew}<span class="new">New</span>{/if}</span>
              {#if j.text && !j.chapter}<span class="d">{j.text}</span>{/if}
            </span>
          </button>
        </li>
      {/each}
    </ol>
  </details>
  <div class="dbtn"><button class="btn" type="button" onclick={() => app.closeDialog(d)}>Close</button></div>
</Modal>

<style>
  .vid {
    display: block;
    margin: 0 auto;
    width: auto;
    max-width: 100%;
    height: min(calc(100dvh - 240px), 720px);
    aspect-ratio: 390 / 844;
    border-radius: 10px;
    background: #000;
  }
  summary {
    cursor: pointer;
    min-height: 44px;
    display: flex;
    align-items: center;
    color: var(--ink-2);
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
  }
  li.chapter {
    margin-top: 6px;
    border-top: 1px solid var(--line);
    padding-top: 2px;
  }
  .jump {
    display: flex;
    gap: 10px;
    width: 100%;
    min-height: 44px;
    padding: 8px 4px;
    border: 0;
    border-radius: 6px;
    background: none;
    color: var(--ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .jump:hover,
  .jump:focus-visible {
    background: var(--panel2);
  }
  .chapter b {
    color: var(--accent);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    font-size: 13px;
  }
  .t {
    flex: none;
    width: 34px;
    color: var(--mute);
    font-variant-numeric: tabular-nums;
  }
  .w {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .d {
    color: var(--ink-2);
    font-size: 14px;
  }
  .new {
    display: inline-block;
    margin-left: 6px;
    padding: 0 6px;
    border-radius: 999px;
    background: var(--accent);
    color: var(--accent-ink);
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    vertical-align: 2px;
  }
</style>
