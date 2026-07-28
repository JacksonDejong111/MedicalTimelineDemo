/**
 * The normalized shape every timeline entity is adapted into, so the swimlane view has ONE
 * render path instead of the old one-off/duration split. A point event is just an interval where
 * `end` equals `start`; an ongoing interval has `end === null` (the renderer extends it to today).
 *
 * Built by the adapter in adapt.ts from the raw `MedicalEvent` data — the DB/API shape is left
 * untouched this pass.
 */

import type { Attachment, EventStatus } from "../data/types";

/** Which swimlane an entity belongs to. Top→bottom render order lives in the lane config (later). */
export type LaneKind =
  | "problem" // diagnoses — horizontal bars
  | "medication" // meds — horizontal bars (dose changes = adjacent segments in one row)
  | "vital" // BP band + weight / BMI trend lines
  | "lab" // analyte observations — trend line + shaded reference band
  | "treatment" // chemo / radiation / therapy programs — horizontal bars
  | "procedure" // procedures + imaging — diamond point markers
  | "routine" // visits + immunizations — collapsed row of ticks
  | "note" // clinician annotations pinned to a date
  | "milestone"; // life events — point markers pinned on the axis

export interface TimelineEvent {
  id: string;
  patientId: string;
  kind: LaneKind;
  label: string; // e.g. "Metformin 500mg"
  start: Date;
  /** null = ongoing (renderer extends to today); `end.getTime() === start.getTime()` = point event. */
  end: Date | null;
  /** Groups recurrences / an analyte's points / a drug's dose segments into ONE row. */
  seriesKey?: string;

  // Lab-only fields (kind === "lab"):
  value?: number; // parsed numeric result
  unit?: string; // "%", "mg/dL", …
  refLow?: number; // reference-range low bound (for banding), when parseable
  refHigh?: number; // reference-range high bound, when parseable
  abnormal?: boolean; // value outside the reference range → reserved high-saturation red

  /** Problems this entity hangs under in "by problem" view (empty/absent → category fallback). */
  relatedProblemIds?: string[];

  // Forward-looking state (Feature 1). Drives the future-region visual language:
  // solid = happened, outlined = scheduled/due, hatched = projected, danger = overdue.
  status?: EventStatus;
  dueDate?: Date;
  intervalMonths?: number;
  refillThrough?: Date; // meds: refill-exhaustion date → hatched runway continuation past today
  projection?: boolean; // ghosted projected mark from a screening interval
  attachments?: Attachment[];

  /** Second (vitals BP band) numeric value — the diastolic to `value`'s systolic. */
  value2?: number;

  /** Everything else, surfaced in the detail panel. Carries the source `MedicalEvent` under `source`. */
  detail?: Record<string, unknown>;
}

/** A single point in time (as opposed to a spanning interval). Compare by time, not reference. */
export const isPoint = (e: TimelineEvent): boolean =>
  e.end !== null && e.end.getTime() === e.start.getTime();

/** An interval still open — the renderer extends it to "today". */
export const isOngoing = (e: TimelineEvent): boolean => e.end === null;
