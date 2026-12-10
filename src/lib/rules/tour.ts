/** The how-to videos (src/lib/data/videos.json; lengths and scene times written by scripts/record-tour.mjs). */
export interface TourScene {
  id: string;
  /** card: a title or end card; scene: a captioned part of the app. */
  kind: string;
  title: string;
  text: string;
  /** Marked NEW in the video. */
  new?: boolean;
  /** Seconds into the video where it starts. */
  at: number;
}

export interface TourVideo {
  id: string;
  title: string;
  /** One line on what it covers. */
  blurb: string;
  /** Seconds. */
  length: number;
  scenes: TourScene[];
}

/** One video as the list and the player show it. */
export interface VideoEntry {
  id: string;
  title: string;
  blurb: string;
  /** "0:48" */
  length: string;
  /** The captions as text (scenes only, in order), for screen readers and searching. */
  captions: { id: string; title: string; text: string; isNew: boolean }[];
  /** The one after it in the list, for the player's Next button. */
  next: { id: string; title: string } | null;
}

/** Minutes and seconds: 65.4 → "1:05". */
export function tourTime(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The video list, in order, each with its length, captions and the next video. */
export function videoList(videos: TourVideo[]): VideoEntry[] {
  return videos.map((v, i) => {
    const after = videos[i + 1];
    return {
      id: v.id,
      title: v.title,
      blurb: v.blurb,
      length: tourTime(v.length),
      captions: v.scenes.filter((s) => s.kind === 'scene').map((s) => ({ id: s.id, title: s.title, text: s.text, isNew: !!s.new })),
      next: after ? { id: after.id, title: after.title } : null,
    };
  });
}

/** The notice's offer: the first video (the highlights), with its length. */
export function firstVideo(videos: TourVideo[]): VideoEntry | null {
  return videoList(videos)[0] ?? null;
}
