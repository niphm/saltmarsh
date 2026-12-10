<script lang="ts">
  import { untrack } from 'svelte';
  import { app, type Dialog } from '../lib/state/app.svelte';
  import { videoList, type TourVideo } from '../lib/rules';
  import VIDEOS from '../lib/data/videos.json';
  import Modal from './Modal.svelte';

  /**
   * The how-to videos (the ? button, the notice, the Sheet): a list, and a player for one of them.
   * Captioned videos recorded by scripts/record-tour.mjs, served with the app.
   */
  let { d: live }: { d: Extract<Dialog, { kind: 'videos' }> } = $props();
  const d = untrack(() => live);
  const base = import.meta.env.BASE_URL;
  const list = videoList(VIDEOS as TourVideo[]);
  let playing = $state(untrack(() => live.play ?? null));
  const video = $derived(list.find((v) => v.id === playing) ?? null);
  /** Back to the list puts focus at its top. */
  let listTop = $state<HTMLElement>();

  function play(id: string): void {
    playing = id;
  }
  function back(): void {
    playing = null;
    queueMicrotask(() => listTop?.focus());
  }
</script>

<Modal title={video ? video.title : 'How-to videos'} onclose={() => app.closeDialog(d)}>
  {#if video}
    {#key video.id}
      <!-- The captions are in the picture; the same words are listed below for screen readers. -->
      <video
        class="vid"
        controls
        playsinline
        muted
        autoplay
        preload="metadata"
        poster="{base}tour/{video.id}.jpg"
        src="{base}tour/{video.id}.mp4"
        aria-describedby="video-words"
      >
        <a href="{base}tour/{video.id}.mp4">Open the video</a>
      </video>
    {/key}
    <ol id="video-words" class="words">
      {#each video.captions as c (c.id)}
        <li><b>{c.title}</b>{#if c.isNew}<span class="new">New</span>{/if} <span class="d">{c.text}</span></li>
      {/each}
    </ol>
    <div class="dbtn">
      <button class="btn" type="button" onclick={back}>All videos</button>
      {#if video.next}
        {@const next = video.next}
        <button class="btn pri" type="button" onclick={() => play(next.id)}>Next: {next.title}</button>
      {/if}
    </div>
  {:else}
    <p class="meta" tabindex="-1" bind:this={listTop}>Short videos of how Saltmarsh works. They play without sound.</p>
    <ul class="list">
      {#each list as v (v.id)}
        <li>
          <button class="pick" type="button" onclick={() => play(v.id)}>
            <img src="{base}tour/{v.id}.jpg" alt="" width="54" height="117" loading="lazy" />
            <span class="txt">
              <b>{v.title}</b>
              <span class="d">{v.blurb}</span>
            </span>
            <span class="len">{v.length}</span>
          </button>
        </li>
      {/each}
    </ul>
    <div class="dbtn"><button class="btn" type="button" onclick={() => app.closeDialog(d)}>Close</button></div>
  {/if}
</Modal>

<style>
  .vid {
    display: block;
    margin: 0 auto;
    width: auto;
    max-width: 100%;
    height: min(calc(100dvh - 260px), 720px);
    aspect-ratio: 390 / 844;
    border-radius: 10px;
    background: #000;
  }
  .words {
    margin: 0;
    padding-left: 20px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 14px;
  }
  .d {
    color: var(--ink-2);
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
  .meta:focus {
    outline: none;
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .pick {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 44px;
    padding: 6px 8px;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--panel);
    color: var(--ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .pick:hover,
  .pick:focus-visible {
    border-color: var(--accent);
    background: var(--panel2);
  }
  .pick img {
    flex: none;
    width: 36px;
    height: 78px;
    object-fit: cover;
    border-radius: 5px;
    background: #000;
  }
  .txt {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .txt .d {
    font-size: 14px;
  }
  .len {
    flex: none;
    color: var(--mute);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
  }
</style>
