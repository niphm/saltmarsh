<script lang="ts">
  import { app } from '../lib/state/app.svelte';
  import CastDialog from './CastDialog.svelte';
  import ChooseDialog from './ChooseDialog.svelte';
  import CoinMenuDialog from './CoinMenuDialog.svelte';
  import ConfirmDialog from './ConfirmDialog.svelte';
  import FormDialog from './FormDialog.svelte';
  import ShortRestDialog from './ShortRestDialog.svelte';
  import OldImportDialog from './OldImportDialog.svelte';
  import LevelUpDialog from './LevelUpDialog.svelte';
  import VideosDialog from './VideosDialog.svelte';

  const d = $derived(app.dialog);
</script>

{#if d?.kind === 'menu'}
  {#key d}<CoinMenuDialog {d} />{/key}
{:else if d?.kind === 'cast'}
  {#key d}<CastDialog {d} />{/key}
{:else if d?.kind === 'confirm'}
  {#key d}<ConfirmDialog {d} />{/key}
{:else if d?.kind === 'choose'}
  {#key d}<ChooseDialog {d} />{/key}
{:else if d?.kind === 'form'}
  {#key d}<FormDialog {d} />{/key}
{:else if d?.kind === 'shortRest'}
  {#key d}<ShortRestDialog {d} />{/key}
{:else if d?.kind === 'oldImport'}
  {#key d}<OldImportDialog {d} />{/key}
{:else if d?.kind === 'levelUp'}
  {#key d}<LevelUpDialog {d} />{/key}
{:else if d?.kind === 'videos'}
  {#key d}<VideosDialog {d} />{/key}
{/if}
