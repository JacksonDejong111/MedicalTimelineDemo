import type { Encounter, MedicalEvent, Patient } from "../data/types";
import type { Snapshot } from "./lanes";
import type { LaneKind, TimelineEvent } from "./model";
import { DAY } from "./scale";

/**
 * Pure, cross-cutting queries used outside the main render path: age-at-a-date (snapshot / compare),
 * and the work-queue triage metadata (Feature 4). No React, no DOM.
 */

/** Age in whole years at a given instant. */
export function ageAt(dobIso: string, dateMs: number): number {
  const b = new Date(dobIso);
  const d = new Date(dateMs);
  let age = d.getFullYear() - b.getFullYear();
  const m = d.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && d.getDate() < b.getDate())) age -= 1;
  return age;
}

export interface QueueMeta {
  lastSeenMs: number | null;
  overdue: number; // overdue screenings + lapsed refills
  careGap: boolean;
  overdueScreening: boolean;
  recentlyDischarged: boolean; // inpatient/ED discharge within 30 days
}

/** Triage metadata for the patient work queue: "who needs me", not "show me Margaret". */
export function workQueueMeta(
  events: MedicalEvent[],
  encounters: Encounter[],
  patient: Patient,
  todayMs: number,
): QueueMeta {
  let overdue = 0;
  let overdueScreening = false;
  for (const e of events) {
    const due = e.dueDate ? new Date(e.dueDate).getTime() : null;
    const isScreening = e.intervalMonths != null;
    if (e.status === "overdue" || (due != null && due < todayMs && isScreening)) {
      overdue++;
      if (isScreening) overdueScreening = true;
    }
    if (
      e.category === "medication" &&
      !e.endDate &&
      e.refillThrough &&
      new Date(e.refillThrough).getTime() < todayMs
    ) {
      overdue++;
    }
  }

  const lastVisit = events
    .filter((e) => e.category === "visit")
    .map((e) => new Date(e.date).getTime())
    .filter((t) => t <= todayMs)
    .sort((a, b) => b - a)[0];
  const lastSeenMs = patient.lastSeen ? new Date(patient.lastSeen).getTime() : (lastVisit ?? null);

  const recentlyDischarged = encounters.some((en) => {
    const end = new Date(en.end).getTime();
    return (en.kind === "inpatient" || en.kind === "ed") && end <= todayMs && todayMs - end <= 30 * DAY;
  });

  return { lastSeenMs, overdue, careGap: overdue > 0, overdueScreening, recentlyDischarged };
}

// ── Compare two dates (Feature 3) ─────────────────────────────────────────────────────────────
export interface DiffItem {
  label: string;
  note?: string;
}
export interface SnapshotDiff {
  added: DiffItem[]; // started between A and B
  removed: DiffItem[]; // stopped between A and B
  changed: DiffItem[]; // dose changed / lab moved
}

const KIND_LABEL: Partial<Record<LaneKind, string>> = {
  problem: "Problem",
  medication: "Medication",
  treatment: "Treatment",
};
const fmtVal = (e: TimelineEvent): string =>
  e.value2 != null
    ? `${e.value}/${e.value2}${e.unit ? " " + e.unit : ""}`
    : `${e.value}${e.unit ? " " + e.unit : ""}`;

/**
 * Diff two snapshots (A = earlier, B = later): what STARTED, what STOPPED, and what CHANGED
 * (a dose swap on the same drug, or a lab/vital that moved). Grouped lists, not a table.
 */
export function diffSnapshots(a: Snapshot, b: Snapshot): SnapshotDiff {
  const key = (e: TimelineEvent) => e.seriesKey ?? e.id;
  const added: DiffItem[] = [];
  const removed: DiffItem[] = [];
  const changed: DiffItem[] = [];

  const durA = new Map([...a.problems, ...a.meds, ...a.treatments].map((e) => [key(e), e]));
  const durB = new Map([...b.problems, ...b.meds, ...b.treatments].map((e) => [key(e), e]));
  for (const [k, e] of durB) if (!durA.has(k)) added.push({ label: e.label, note: KIND_LABEL[e.kind] });
  for (const [k, e] of durA) if (!durB.has(k)) removed.push({ label: e.label, note: KIND_LABEL[e.kind] });
  for (const [k, e] of durB) {
    const prev = durA.get(k);
    if (prev && prev.label !== e.label) changed.push({ label: e.label, note: `${prev.label} → ${e.label}` });
  }

  const measA = new Map([...a.labs, ...a.vitals].map((e) => [key(e), e]));
  const measB = new Map([...b.labs, ...b.vitals].map((e) => [key(e), e]));
  for (const [k, e] of measB) {
    const prev = measA.get(k);
    if (!prev) {
      if (e.value != null) added.push({ label: e.label, note: fmtVal(e) });
    } else if (prev.value !== e.value || prev.value2 !== e.value2) {
      changed.push({ label: e.label, note: `${fmtVal(prev)} → ${fmtVal(e)}` });
    }
  }

  return { added, removed, changed };
}
