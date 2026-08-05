import type { MedicalEvent } from "../data/types";
import { laneColor } from "../theme/tokens";
import type { LaneKind, TimelineEvent } from "./model";

/**
 * Pure layout/logic for the swimlane timeline: lane config, greedy interval packing, point
 * clustering, the "snapshot at a date" query, and the best-effort problem associations used by
 * the "by problem" view. No React, no DOM — all trivially testable and memoizable.
 */

export type LaneShape = "bar" | "line" | "diamond" | "tick" | "note";

export interface LaneDef {
  kind: LaneKind;
  label: string;
  color: string;
  shape: LaneShape;
}

/** Category lanes, top → bottom. Milestones are NOT here — they render pinned on the axis. */
export const LANES: readonly LaneDef[] = [
  { kind: "problem", label: "Problems", color: laneColor.problem, shape: "bar" },
  { kind: "medication", label: "Medications", color: laneColor.medication, shape: "bar" },
  { kind: "treatment", label: "Treatments", color: laneColor.treatment, shape: "bar" },
  { kind: "vital", label: "Vitals", color: laneColor.vital, shape: "line" },
  { kind: "lab", label: "Labs", color: laneColor.lab, shape: "line" },
  { kind: "procedure", label: "Procedures & imaging", color: laneColor.procedure, shape: "diamond" },
  { kind: "routine", label: "Routine care", color: laneColor.routine, shape: "tick" },
  { kind: "note", label: "Notes", color: laneColor.note, shape: "note" },
];

/** The source MedicalEvent stashed on a mark by the adapter (for detail + associations). */
export const sourceOf = (e: TimelineEvent): MedicalEvent | undefined =>
  e.detail?.source as MedicalEvent | undefined;

/** Resolve an interval's end in ms, treating an ongoing (null) end as "today". */
export const endMs = (e: TimelineEvent, todayMs: number): number =>
  e.end === null ? todayMs : e.end.getTime();

// ── Interval packing ────────────────────────────────────────────────────────────────────────
export interface Placed {
  item: TimelineEvent;
  row: number;
}

/**
 * Greedy first-fit row packing: sort by start, drop each interval into the first row whose last
 * mark has already ended, else open a new row. Non-overlapping marks share a row (dense, not
 * one-row-per-entity). Rows are scale-independent (packed in time), so they don't jump on zoom;
 * a 1px render inset keeps abutting bars visually separate.
 */
export function packRows(items: TimelineEvent[], todayMs: number): { rowCount: number; placed: Placed[] } {
  const sorted = [...items].sort((a, b) => a.start.getTime() - b.start.getTime());
  const rowEnds: number[] = [];
  const placed: Placed[] = [];
  for (const item of sorted) {
    const s = item.start.getTime();
    const e = endMs(item, todayMs);
    let row = rowEnds.findIndex((end) => end <= s);
    if (row === -1) {
      row = rowEnds.length;
      rowEnds.push(e);
    } else {
      rowEnds[row] = Math.max(rowEnds[row], e);
    }
    placed.push({ item, row });
  }
  return { rowCount: Math.max(1, rowEnds.length), placed };
}

// ── Point clustering ────────────────────────────────────────────────────────────────────────
export interface Cluster {
  x: number;
  items: TimelineEvent[];
}

/** Merge points within `minGap` px of the previous one into a single marker, centred on the mean x. */
export function clusterByX(points: { item: TimelineEvent; x: number }[], minGap = 8): Cluster[] {
  const sorted = [...points].sort((a, b) => a.x - b.x);
  const acc: { sum: number; lastX: number; items: TimelineEvent[] }[] = [];
  for (const p of sorted) {
    const last = acc[acc.length - 1];
    if (last && p.x - last.lastX <= minGap) {
      last.items.push(p.item);
      last.sum += p.x;
      last.lastX = p.x;
    } else {
      acc.push({ sum: p.x, lastX: p.x, items: [p.item] });
    }
  }
  return acc.map((c) => ({ x: c.sum / c.items.length, items: c.items }));
}

/** Group lab marks into one series per analyte, each sorted oldest → newest. */
export function groupByAnalyte(labs: TimelineEvent[]): Map<string, TimelineEvent[]> {
  const map = new Map<string, TimelineEvent[]>();
  for (const l of labs) {
    const key = l.seriesKey ?? l.label;
    (map.get(key) ?? map.set(key, []).get(key)!).push(l);
  }
  for (const arr of map.values()) arr.sort((a, b) => a.start.getTime() - b.start.getTime());
  return map;
}

/** Group routine marks into one series per recurrence key (flu shots, physicals…). */
export function groupBySeries(items: TimelineEvent[]): Map<string, TimelineEvent[]> {
  const map = new Map<string, TimelineEvent[]>();
  for (const it of items) {
    const key = it.seriesKey ?? it.label;
    (map.get(key) ?? map.set(key, []).get(key)!).push(it);
  }
  for (const arr of map.values()) arr.sort((a, b) => a.start.getTime() - b.start.getTime());
  return map;
}

/** Does `label` fit inside a bar `barWidth` px wide? (≈7px/char + 16px padding.) */
export const labelFits = (label: string, barWidth: number): boolean => label.length * 7 + 16 < barWidth;

// ── Snapshot at a date ──────────────────────────────────────────────────────────────────────
export interface Snapshot {
  dateMs: number;
  problems: TimelineEvent[];
  meds: TimelineEvent[];
  treatments: TimelineEvent[];
  labs: TimelineEvent[]; // most-recent value per analyte, as of the date
  vitals: TimelineEvent[]; // most-recent reading per vital series, as of the date
}

/** Everything ACTIVE on a given date: open problems/meds/treatments + the latest lab & vital. */
export function snapshotAt(items: TimelineEvent[], dateMs: number, todayMs: number): Snapshot {
  const active = (e: TimelineEvent): boolean =>
    !e.projection && e.start.getTime() <= dateMs && dateMs <= endMs(e, todayMs);
  const byKind = (k: LaneKind) => items.filter((e) => e.kind === k && active(e));

  const latestPerSeries = (kind: LaneKind): TimelineEvent[] => {
    const latest = new Map<string, TimelineEvent>();
    for (const e of items) {
      if (e.kind !== kind || e.projection || e.value == null || e.start.getTime() > dateMs) continue;
      const key = e.seriesKey ?? e.label;
      const cur = latest.get(key);
      if (!cur || e.start.getTime() > cur.start.getTime()) latest.set(key, e);
    }
    return [...latest.values()].sort((a, b) => a.label.localeCompare(b.label));
  };

  return {
    dateMs,
    problems: byKind("problem"),
    meds: byKind("medication"),
    treatments: byKind("treatment"),
    labs: latestPerSeries("lab"),
    vitals: latestPerSeries("vital"),
  };
}

// ── By-problem grouping (best-effort) ───────────────────────────────────────────────────────
export interface ProblemGroup {
  problem: TimelineEvent | null; // null = "Other / unlinked"
  children: TimelineEvent[];
}

/**
 * Group meds/labs/treatments/procedures under the problem they most likely belong to. The source
 * data carries no explicit `relatedProblemIds`, so this is heuristic: an item links to a problem
 * that shares its body region and whose interval overlaps the item's start; ties break to the
 * latest-starting such problem. Unlinkable items fall into an "Other" group. Falls back to an
 * empty list when the patient has no problems (caller then renders the category view).
 */
export function groupByProblem(items: TimelineEvent[], todayMs: number): ProblemGroup[] {
  const problems = items.filter((e) => e.kind === "problem");
  if (problems.length === 0) return [];

  const groups = new Map<string, ProblemGroup>();
  for (const p of problems) groups.set(p.id, { problem: p, children: [] });
  const other: ProblemGroup = { problem: null, children: [] };

  const linkable = new Set<LaneKind>(["medication", "lab", "treatment", "procedure"]);
  for (const item of items) {
    if (!linkable.has(item.kind)) continue;
    const region = sourceOf(item)?.bodyRegion;
    const t = item.start.getTime();
    const candidates = problems.filter((p) => {
      const pr = sourceOf(p)?.bodyRegion;
      return pr && region && pr === region && p.start.getTime() <= t && t <= endMs(p, todayMs);
    });
    if (candidates.length > 0) {
      candidates.sort((a, b) => b.start.getTime() - a.start.getTime());
      groups.get(candidates[0].id)!.children.push(item);
    } else {
      other.children.push(item);
    }
  }

  const ordered = problems
    .slice()
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .map((p) => groups.get(p.id)!);
  if (other.children.length > 0) ordered.push(other);
  return ordered;
}
