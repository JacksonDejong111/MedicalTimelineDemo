import type { EventCategory, MedicalEvent } from "./types";
import { DURATION_CATEGORIES } from "./categories";
import { DAY } from "../timeline/scale";

/** The demo "now" — the timeline's right edge (birth -> today). Real current date. */
export const now = (): Date => new Date();

/** Whole years between an ISO date-of-birth and `asOf`. */
export function ageFromDob(dob: string, asOf: Date = now()): number {
  const b = new Date(dob);
  let age = asOf.getFullYear() - b.getFullYear();
  const m = asOf.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && asOf.getDate() < b.getDate())) age -= 1;
  return age;
}

/** Earliest / latest event dates for a set of events (undefined if empty). */
export function eventSpan(events: MedicalEvent[]): { start?: string; end?: string } {
  if (events.length === 0) return {};
  let start = events[0].date;
  let end = events[0].date;
  for (const e of events) {
    if (e.date < start) start = e.date;
    if (e.date > end) end = e.date;
  }
  return { start, end };
}

/** Count events per category. */
export function categoryCounts(events: MedicalEvent[]): Partial<Record<EventCategory, number>> {
  const out: Partial<Record<EventCategory, number>> = {};
  for (const e of events) out[e.category] = (out[e.category] ?? 0) + 1;
  return out;
}

export const yearOf = (iso: string): number => new Date(iso).getFullYear();

export interface EventSpan {
  start: number; // ms
  end: number; // ms (today if still ongoing)
  ongoing: boolean;
  days: number;
}

/**
 * The duration of an event, or `null` if it's a point in time. Diagnoses / medications /
 * treatments have durations: from `date` to `endDate`, or ongoing (→ today) when `endDate`
 * is omitted. Everything else (procedures, imaging, labs, visits, immunizations, milestones)
 * is a single point.
 */
export function eventSpanFor(e: MedicalEvent, asOf: Date = now()): EventSpan | null {
  if (!DURATION_CATEGORIES.has(e.category)) return null;
  const start = new Date(e.date).getTime();
  const ongoing = !e.endDate;
  const end = Math.max(start, e.endDate ? new Date(e.endDate).getTime() : asOf.getTime());
  return { start, end, ongoing, days: (end - start) / DAY };
}
