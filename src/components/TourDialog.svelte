<script lang="ts">
  import { untrack } from 'svelte';
  import { app, type Dialog } from '../lib/state/app.svelte';
  import TOUR from '../lib/data/tour.json';
  import Modal from './Modal.svelte';

  /** The 1-minute tour: a captioned video recorded by scripts/record-tour.mjs, served with the app. */
  let { d: live }: { d: Extract<Dialog, { kind: 'tour' }> } = $props();
  const d = untrack(() => live);
  const base = import.meta.env.BASE_URL;
</script>

<Modal title="The 1-minute tour" onclose={() => app.closeDialog(d)}>
  <!-- The captions are in the picture; the same words are listed below for screen readers and searching. -->
  <video class="vid" controls playsinline muted autoplay preload="metadata" poster="{base}tour/poster.jpg" src="{base}tour/tour.mp4" aria-describedby="tour-words">
    <a href="{base}tour/tour.mp4">Open the tour video</a>
  </video>
  <details>
    <summary>What the tour says</summary>
    <ol id="tour-words">
      {#each TOUR as s (s.id)}<li>{s.text}</li>{/each}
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
    margin: 0;
    padding-left: 22px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
</style>
