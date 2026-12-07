import { db } from './client';

/*
 * Portraits live in the private "portraits" Storage bucket, at <user id>/<character id>/<name>.jpg,
 * and a character's `portrait` field holds that path. A picture picked offline is held as a data URL
 * until cloud save uploads it and swaps in the path. Files are never overwritten (each upload gets a
 * new name), so a downloaded picture is kept in the browser's cache for good and shows offline.
 */
const BUCKET = 'portraits';
const CACHE = 'turnwise-portraits';
const cacheKey = (path: string) => `https://portraits.turnwise.invalid/${path}`;

/** A data URL or other URL that can be shown as it is. */
export const isInline = (src: string): boolean => /^(data:|blob:|https?:)/.test(src);

async function fromCache(path: string): Promise<Blob | null> {
  try {
    const hit = await (await caches.open(CACHE)).match(cacheKey(path));
    return hit ? await hit.blob() : null;
  } catch {
    return null;
  }
}

async function toCache(path: string, blob: Blob): Promise<void> {
  try {
    await (await caches.open(CACHE)).put(cacheKey(path), new Response(blob, { headers: { 'Content-Type': blob.type } }));
  } catch {
    // No cache (private browsing, or not a secure page): the picture still shows, it just downloads again.
  }
}

class Portraits {
  /** Storage path → object URL for pictures already loaded. */
  urls = $state.raw<Record<string, string>>({});
  private loading = new Set<string>();
  private failed = new Set<string>();

  /** Something an <img> can show for a portrait field, or '' while it loads (the initial shows). */
  url(src: string): string {
    if (!src) return '';
    return isInline(src) ? src : (this.urls[src] ?? '');
  }

  async load(path: string): Promise<void> {
    if (!path || isInline(path) || this.urls[path] || this.loading.has(path)) return;
    this.loading.add(path);
    try {
      let blob = await fromCache(path);
      if (!blob) {
        const { data, error } = await db.storage.from(BUCKET).download(path);
        if (error) throw error;
        blob = data;
        await toCache(path, blob);
      }
      this.failed.delete(path);
      this.urls = { ...this.urls, [path]: URL.createObjectURL(blob) };
    } catch {
      this.failed.add(path);
    } finally {
      this.loading.delete(path);
    }
  }

  /** Try again for pictures that couldn't be loaded (called when the connection comes back). */
  retry(): void {
    for (const path of [...this.failed]) void this.load(path);
  }

  /** Upload a picture held as a data URL. Returns its Storage path. */
  async upload(userId: string, characterId: string, target: string, dataUrl: string): Promise<string> {
    const blob = await (await fetch(dataUrl)).blob();
    const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${userId}/${characterId}/${target}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const { error } = await db.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false });
    if (error) throw error;
    await toCache(path, blob);
    this.urls = { ...this.urls, [path]: URL.createObjectURL(blob) };
    return path;
  }

  /** Remove a deleted character's pictures. Best effort: a leftover file is harmless. */
  async removeFolder(userId: string, characterId: string): Promise<void> {
    const folder = `${userId}/${characterId}`;
    const { data } = await db.storage.from(BUCKET).list(folder);
    if (data?.length) await db.storage.from(BUCKET).remove(data.map((f) => `${folder}/${f.name}`));
  }

  /** Forget every picture on this device (signing out). */
  async clear(): Promise<void> {
    for (const u of Object.values(this.urls)) URL.revokeObjectURL(u);
    this.urls = {};
    this.failed.clear();
    try {
      await caches.delete(CACHE);
    } catch {
      // nothing cached
    }
  }
}

export const portraits = new Portraits();
