<script lang="ts">
  import { untrack } from 'svelte';
  import { app, type Dialog } from '../lib/state/app.svelte';
  import { coinMenu } from '../lib/rules';
  import Empty from './Empty.svelte';
  import Modal from './Modal.svelte';

  let { d: live }: { d: Extract<Dialog, { kind: 'menu' }> } = $props();
  // Each instance is keyed to one dialog. Props are live (they would read the next dialog once this one
  // closes), so keep this dialog's own object.
  const d = untrack(() => live);
  const m = $derived(coinMenu(app.current, d.actorId, d.coin));
</script>

<Modal title={m.title} onclose={() => app.closeDialog(d)}>
  {#if m.warning}<p class="warn">{m.warning}</p>{/if}
  <p class="meta">{m.head}</p>

  {#each m.groups as g (g.key)}
    <details class="grp" open={g.open}>
      <summary><b>{g.title}</b><span class="meta">{g.summary}</span></summary>
      <div class="opts">
        {#each g.options as o (o.key)}
          <div class="opt" class:dim={!!o.unavailable}>
            <div class="txt">
              <b>{o.name}</b>{#if o.note}<span class="tag c">{o.note}</span>{/if}
              <div class="meta">{o.unavailable || o.detail}</div>
            </div>
            <button
              class="btn pri sm hit"
              type="button"
              aria-label="{o.button} {o.name}"
              disabled={!!o.unavailable}
              onclick={() => app.takeOption(o.command)}
            >
              {o.button}
            </button>
          </div>
        {/each}
      </div>
    </details>
  {/each}

  {#if m.empty}<Empty text={m.empty} />{/if}

  <div class="dbtn">
    {#if m.footer}
      {@const action = m.footer.action}
      <button class="btn l" type="button" onclick={() => app.menuFooter(d.actorId, d.coin, action)}>{m.footer.label}</button>
    {/if}
    <button class="btn" type="button" onclick={() => app.closeDialog(d)}>Close</button>
  </div>
</Modal>

<style>
  .warn {
    color: var(--warn);
    font-weight: 700;
  }
  .grp {
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--panel2);
  }
  summary {
    list-style: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    font-size: 17px;
    min-height: 44px;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary::before {
    content: '+';
    font-weight: 700;
    color: var(--accent);
    width: 14px;
    text-align: center;
  }
  .grp[open] summary::before {
    content: '\2212';
  }
  summary .meta {
    margin-left: auto;
  }
  .grp[open] summary {
    border-bottom: 1px solid var(--line);
  }
  .opts {
    padding: 8px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .opt {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 8px 10px;
    display: flex;
    gap: 10px;
    align-items: center;
  }
  /* Unavailable: the name is muted and the border dashed, but the reason stays readable. */
  .opt.dim {
    border-style: dashed;
  }
  .opt.dim b {
    color: var(--mute);
  }
  .txt {
    flex: 1;
    min-width: 0;
  }
  .txt .tag {
    margin-left: 4px;
  }
</style>
