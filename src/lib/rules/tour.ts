/** The tour video's scenes (src/lib/data/tour.json, written by scripts/record-tour.mjs). */
export interface TourScene {
  id: string;
  /** card: the title or end card; chapter: a chapter card; scene: a captioned part of the app. */
  kind: string;
  title: string;
  text: string;
  /** Marked NEW in the video. */
  new: boolean;
  /** Seconds into the video where it starts. */
  at: number;
}

export interface TourJump {
  id: string;
  /** "1:05" */
  time: string;
  at: number;
  title: string;
  text: string;
  chapter: boolean;
  isNew: boolean;
}

/** Minutes and seconds: 65.4 → "1:05". */
export function tourTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The tour dialog's "Jump to a part" list: every chapter and scene, in order (not the title card). */
export function tourJumps(scenes: TourScene[]): TourJump[] {
  return scenes
    .filter((s) => s.id !== 'title')
    .map((s) => ({ id: s.id, time: tourTime(s.at), at: s.at, title: s.title, text: s.text, chapter: s.kind === 'chapter', isNew: s.new }));
}
