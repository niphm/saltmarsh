/*
 * How this device and cloud save are reconciled. Pure, so it is unit-tested.
 *
 * The rule is last write wins, per character:
 * - Changes made on this device are saved to the cloud as soon as they can be (debounced). While
 *   offline they wait on the device, marked unsaved, and go up when the connection is back.
 * - When the app starts, comes back online or is brought back to the front, it compares its copies
 *   with the cloud. A character this device hasn't changed takes the cloud's copy if the cloud's is
 *   different. A character with unsaved changes here keeps them and overwrites the cloud's copy.
 * - A character deleted on another device is deleted here too, unless it has unsaved changes here,
 *   in which case it is saved again.
 */

/** What this device knows about one character's cloud copy. */
export interface SyncMeta {
  /** Changed here since the last successful save. */
  dirty: boolean;
  /** The cloud copy's updated_at when this device last saved or loaded it; null if never. */
  syncedAt: string | null;
}

export interface LocalEntry {
  id: string;
  /**
   * The bundled example. Untouched, it stays on this device and is dropped once the account has
   * characters. Once changed, it is saved like any other character, so the change isn't lost.
   */
  example: boolean;
  meta: SyncMeta | undefined;
}

export interface RemoteEntry {
  id: string;
  updated_at: string;
}

export interface SyncPlan {
  /** Download these from the cloud and replace (or add) them here. */
  take: string[];
  /** Save these to the cloud. */
  push: string[];
  /** Remove these from this device. */
  remove: string[];
}

export function planSync(local: LocalEntry[], remote: RemoteEntry[], pendingDeletes: string[] = []): SyncPlan {
  const plan: SyncPlan = { take: [], push: [], remove: [] };
  const deleting = new Set(pendingDeletes);
  const here = new Map(local.map((l) => [l.id, l]));
  const there = new Map(remote.map((r) => [r.id, r]));

  for (const r of remote) {
    if (deleting.has(r.id)) continue; // deleted here; the delete goes up next
    const l = here.get(r.id);
    if (!l) plan.take.push(r.id);
    else if (l.meta?.dirty) plan.push.push(r.id);
    else if (l.meta?.syncedAt !== r.updated_at) plan.take.push(r.id);
  }

  for (const l of local) {
    if (there.has(l.id)) continue;
    if (l.meta?.syncedAt) {
      // It was in the cloud and now isn't: deleted on another device.
      if (l.meta.dirty) plan.push.push(l.id);
      else plan.remove.push(l.id);
    } else if (l.example && !l.meta?.dirty) {
      if (remote.length) plan.remove.push(l.id);
    } else plan.push.push(l.id);
  }

  return plan;
}
