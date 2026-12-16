// What the broker sends the app (src/ imports these types too).

export type FmiLanguage = 'en' | 'fi' | 'sv';

export interface FmiWarningText {
  /** E.g. "Wind warning for sea areas". */
  event: string;
  headline?: string;
  description: string;
  instruction?: string;
  /** Area names, e.g. ["Gulf of Finland"]. */
  areas: string[];
}

export interface FmiWarning {
  /** The CAP file's path under https://alerts.fmi.fi/cap/ (never changes). */
  id: string;
  level: 'yellow' | 'orange' | 'red';
  /** ISO times with offset, as FMI gives them. */
  onset?: string;
  expires?: string;
  /** Per language; FMI sends English, Finnish and Swedish. */
  texts: Partial<Record<FmiLanguage, FmiWarningText>>;
  /**
   * The areas' outlines, each a closed ring as flat [lat, lng, lat, lng, …]
   * in units of 0.005° (about 500 m): simplified, and small to send.
   */
  polygons: number[][];
  /** Around all the polygons. */
  box: Box;
}

export interface FmiWarningList {
  /** When the broker last read FMI's list (ISO). */
  updated: string;
  /** True when FMI couldn't be reached and this is the last good list. */
  stale?: boolean;
  /** Ids of the warnings in effect (see FmiWarning.id). */
  ids: string[];
  /**
   * Bounding boxes of the warnings the broker has already read, so the app
   * can skip those nowhere near its point. Missing: not read yet (fetch it);
   * null: nothing to show (a cancellation).
   */
  boxes?: Record<string, Box | null>;
}

/** [south, west, north, east] in polygon units (see GRID). */
export type Box = [number, number, number, number];

/** Polygon units per degree (0.005° grid). */
export const GRID = 200;

// ── The rest of Europe: MeteoAlarm's warnings through MeteoGate (eu-warnings.ts) ──

/** One area of a warning: its id (for its outline) and its box (GRID units). */
export interface EuArea {
  id: string;
  box: Box;
}

export interface EuWarningList {
  /** When the broker last read MeteoGate's list for the country (ISO). */
  updated?: string;
  /** True when MeteoGate couldn't be reached lately: the last good list. */
  stale?: boolean;
  /** False until the broker has read the whole country once (first visit). */
  complete: boolean;
  /** The warnings in effect (or issued ahead), each with its areas' boxes. */
  warnings: { id: string; areas: EuArea[] }[];
}

/** One warning, compact, in English (from its CAP file; never changes). */
export interface EuWarning {
  id: string;
  /** The CAP identifier, which later updates name in `references`. */
  identifier: string;
  msgType: 'Alert' | 'Update' | 'Cancel';
  /** Identifiers of the earlier versions this one replaces. */
  references: string[];
  level: 'yellow' | 'orange' | 'red';
  /** E.g. "Wind", from MeteoAlarm's awareness type. */
  type?: string;
  event: string;
  headline?: string;
  description: string;
  instruction?: string;
  /** ISO times with offset, as given. */
  onset?: string;
  expires?: string;
  /** The national service, e.g. "Deutscher Wetterdienst", and its page. */
  sender?: string;
  web?: string;
}

/** An area's exact outline, as FmiWarning.polygons. */
export interface EuShape {
  id: string;
  polygons: number[][];
  box: Box;
}
