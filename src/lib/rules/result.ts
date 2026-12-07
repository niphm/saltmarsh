/**
 * What a rules function returns. On success the change is committed (and can be undone);
 * `message` is shown as a confirmation with Undo. On failure nothing is committed and
 * `error` is shown without Undo.
 */
export type Result = { ok: true; message?: string } | { ok: false; error: string };

export const ok = (message?: string): Result => (message === undefined ? { ok: true } : { ok: true, message });
export const fail = (error: string): Result => ({ ok: false, error });
