import type { ClinicalNote, EventCategory, MedicalEvent, VitalReading } from "../data/types";
import type { LaneKind, TimelineEvent } from "./model";

/**
 * Adapter: raw `MedicalEvent[]` → normalized `TimelineEvent[]` for the swimlane timeline.
 *
 * Pure and deterministic — no "now" is read here. Ongoing intervals carry `end === null` and the
 * renderer extends them to today, which keeps this function easy to memoize and test. The DB/API
 * layer is untouched this pass; this is a read-only projection of it.
 *
 * Two things fan out here:
 *  - `bloodwork` has no bar of its own. Instead every numeric value on ANY event — a lab panel,
 *    but ALSO the HbA1c recorded at a diabetes diagnosis — becomes a `lab` observation, so an
 *    analyte's trend is assembled from wherever it was actually measured (most analytes are
 *    recorded only 1–3 times, so harvesting them all is what makes a trend line possible).
 *  - A multi-analyte panel (a renal panel → eGFR + creatinine) expands to one lab point each.
 *
 * Note: a `diagnosis`/`treatment` whose `endDate === date` naturally collapses to a point event
 * (`end` equals `start`), which is how the seed encodes one-shot items (an MI, a fitting session).
 */

/** Category → its primary lane. `bloodwork` has no primary mark — it exists only as lab points. */
const PRIMARY_KIND: Record<EventCategory, LaneKind | null> = {
  diagnosis: "problem",
  medication: "medication",
  treatment: "treatment",
  procedure: "procedure",
  imaging: "procedure",
  immunization: "routine",
  visit: "routine",
  milestone: "milestone",
  bloodwork: null,
};

/** Lanes whose marks span start→end; everything else is a point (`end === start`). */
const DURATION_KINDS: ReadonlySet<LaneKind> = new Set<LaneKind>([
  "problem",
  "medication",
  "treatment",
]);

const slug = (s: string): string =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Drug name without the trailing dose, so "Metformin 500mg" and a later dose share one series. */
export const drugKey = (title: string): string => slug(title.replace(/\s+\d.*$/, "")) || slug(title);
/** Display name without the dose: "Metformin 500mg" → "Metformin". */
export const drugName = (title: string): string => title.replace(/\s+\d.*$/, "").trim() || title;
/** Just the dose part: "Metformin 500mg" → "500mg" (empty if none). */
export const doseOf = (title: string): string => (/\s+(\d.*)$/.exec(title)?.[1] ?? "").trim();

/**
 * Parse a result string like "7.8 %", "165 mg/dL", "5.6 ×10⁹/L" → number + unit.
 * Blood pressure ("148/92 mmHg") and qualitative results ("Positive") return null — they are not
 * a single numeric analyte and must not land on a trend line.
 */
export function parseValue(raw: string): { value: number; unit?: string } | null {
  const s = raw.trim();
  if (/^\d+(\.\d+)?\s*\/\s*\d/.test(s)) return null; // blood-pressure style "148/92"
  const m = /^(-?\d+(?:\.\d+)?)\s*(.*)$/.exec(s);
  if (!m) return null;
  const unit = m[2].trim();
  return { value: parseFloat(m[1]), unit: unit || undefined };
}

/**
 * Parse a reference range like "<7.0 (target)", "0.4–4.0", ">60", "<70 (high risk)" → low/high
 * bounds where present. Returns null when nothing numeric is parseable (e.g. a BP-style "<130/80").
 */
export function parseRef(raw?: string): { low?: number; high?: number } | null {
  if (!raw) return null;
  const s = raw.trim();
  if (/\d\s*\/\s*\d/.test(s)) return null; // BP-style ref, not a single band
  const range = /(-?\d+(?:\.\d+)?)\s*[–—-]\s*(-?\d+(?:\.\d+)?)/.exec(s);
  if (range) return { low: parseFloat(range[1]), high: parseFloat(range[2]) };
  const lt = /^<\s*(-?\d+(?:\.\d+)?)/.exec(s);
  if (lt) return { high: parseFloat(lt[1]) };
  const gt = /^>\s*(-?\d+(?:\.\d+)?)/.exec(s);
  if (gt) return { low: parseFloat(gt[1]) };
  return null;
}

const isAbnormal = (value: number, low?: number, high?: number): boolean =>
  (low != null && value < low) || (high != null && value > high);

/** A fresh Date equal to `start`, marking a point event (kept distinct so callers never alias). */
const pointEnd = (start: Date): Date => new Date(start.getTime());

/** The primary mark for one event (bar or point), or null for `bloodwork` (represented as labs). */
function toPrimary(e: MedicalEvent): TimelineEvent | null {
  const kind = PRIMARY_KIND[e.category];
  if (!kind) return null;
  const start = new Date(e.date);
  const end = DURATION_KINDS.has(kind)
    ? e.endDate
      ? new Date(e.endDate)
      : null // ongoing
    : pointEnd(start); // point event
  const seriesKey =
    kind === "medication"
      ? `med-${drugKey(e.title)}`
      : kind === "routine"
        ? `routine-${slug(e.title)}`
        : undefined;
  return {
    id: e.id,
    patientId: e.patientId,
    kind,
    label: e.title,
    start,
    end,
    seriesKey,
    status: e.status,
    dueDate: e.dueDate ? new Date(e.dueDate) : undefined,
    intervalMonths: e.intervalMonths,
    refillThrough: e.refillThrough ? new Date(e.refillThrough) : undefined,
    attachments: e.attachments,
    detail: { source: e },
  };
}

/** Lab observations pulled from an event's `values[]` — numeric only, one point per analyte. */
function toLabs(e: MedicalEvent): TimelineEvent[] {
  if (!e.values || e.values.length === 0) return [];
  const start = new Date(e.date);
  const out: TimelineEvent[] = [];
  for (const v of e.values) {
    const parsed = parseValue(v.value);
    if (!parsed) continue; // qualitative / BP — not a trend point
    const ref = parseRef(v.refRange);
    out.push({
      id: `${e.id}~${slug(v.label)}`,
      patientId: e.patientId,
      kind: "lab",
      label: v.label,
      start,
      end: pointEnd(start),
      seriesKey: `lab-${slug(v.label)}`,
      value: parsed.value,
      unit: parsed.unit,
      refLow: ref?.low,
      refHigh: ref?.high,
      abnormal: isAbnormal(parsed.value, ref?.low, ref?.high),
      detail: { source: e, analyte: v.label, rawValue: v.value, rawRef: v.refRange },
    });
  }
  // A bloodwork panel with only qualitative values would otherwise vanish — keep one point for it.
  if (out.length === 0 && e.category === "bloodwork") {
    const v = e.values[0];
    out.push({
      id: `${e.id}~${slug(v.label)}`,
      patientId: e.patientId,
      kind: "lab",
      label: v.label,
      start,
      end: pointEnd(start),
      seriesKey: `lab-${slug(v.label)}`,
      detail: { source: e, analyte: v.label, rawValue: v.value, rawRef: v.refRange },
    });
  }
  return out;
}

/**
 * Adapt one patient's events into normalized timeline entities. Pass the events for a SINGLE
 * patient (matches the per-patient scoping the app already uses).
 *
 * `relatedProblemIds` is intentionally left unset here: the source data carries no problem
 * associations (only `bodyRegion`, which is too coarse — "blood_systemic" spans several
 * conditions). The "by problem" view (step 8) falls back to category grouping until real
 * associations exist, per spec.
 */
export function adaptEvents(events: MedicalEvent[]): TimelineEvent[] {
  const out: TimelineEvent[] = [];
  for (const e of events) {
    const primary = toPrimary(e);
    if (primary) out.push(primary);
    out.push(...toLabs(e));
  }
  return out;
}

/**
 * Vitals → `vital` marks, reusing the same analyte-trend shape as labs (so ONE renderer handles
 * both). BP is a systolic/diastolic pair on a single mark (`value` = systolic, `value2` = diastolic)
 * → drawn as a shaded band. Weight and BMI are ordinary trend series.
 */
export function adaptVitals(vitals: VitalReading[], patientId: string): TimelineEvent[] {
  const out: TimelineEvent[] = [];
  vitals.forEach((v, i) => {
    const start = new Date(v.date);
    const end = pointEnd(start);
    if (v.systolic != null && v.diastolic != null) {
      out.push({
        id: `${patientId}-vit-bp-${i}`,
        patientId,
        kind: "vital",
        label: "Blood pressure",
        start,
        end,
        seriesKey: "vital-bp",
        value: v.systolic,
        value2: v.diastolic,
        unit: "mmHg",
        refHigh: 130, // systolic goal — context band
        refLow: 70, // diastolic floor
        abnormal: v.systolic >= 140 || v.diastolic >= 90,
        detail: { source: { kind: "vital", label: "Blood pressure", ...v } },
      });
    }
    if (v.weight != null) {
      out.push({
        id: `${patientId}-vit-wt-${i}`,
        patientId,
        kind: "vital",
        label: "Weight",
        start,
        end,
        seriesKey: "vital-weight",
        value: v.weight,
        unit: "kg",
        detail: { source: { kind: "vital", label: "Weight", ...v } },
      });
    }
    if (v.bmi != null) {
      out.push({
        id: `${patientId}-vit-bmi-${i}`,
        patientId,
        kind: "vital",
        label: "BMI",
        start,
        end,
        seriesKey: "vital-bmi",
        value: v.bmi,
        unit: "",
        refLow: 18.5,
        refHigh: 25,
        abnormal: v.bmi >= 25 || v.bmi < 18.5,
        detail: { source: { kind: "vital", label: "BMI", ...v } },
      });
    }
  });
  return out;
}

/** Clinician notes → `note` point marks (click opens the note). */
export function adaptNotes(notes: ClinicalNote[]): TimelineEvent[] {
  return notes.map((n) => {
    const start = new Date(n.date);
    return {
      id: n.id,
      patientId: n.patientId,
      kind: "note" as const,
      label: n.author,
      start,
      end: pointEnd(start),
      detail: { source: n, note: n },
    };
  });
}

/**
 * Projected screening/monitoring marks (Feature 1): any event carrying `intervalMonths` + `dueDate`
 * projects a ghosted bar from its last occurrence to the next due date, flagged overdue vs. today.
 * Rendered hatched/outlined; the danger role kicks in when overdue.
 */
export function projectionMarks(events: MedicalEvent[], todayMs: number): TimelineEvent[] {
  const out: TimelineEvent[] = [];
  for (const e of events) {
    if (e.intervalMonths == null || !e.dueDate) continue;
    const kind: LaneKind = e.category === "bloodwork" ? "lab" : (PRIMARY_KIND[e.category] ?? "routine");
    const start = new Date(e.date);
    const due = new Date(e.dueDate);
    out.push({
      id: `${e.id}~due`,
      patientId: e.patientId,
      kind,
      label: `${e.title} (q${e.intervalMonths}mo)`,
      start,
      end: new Date(Math.max(due.getTime(), start.getTime())),
      projection: true,
      status: due.getTime() < todayMs ? "overdue" : "scheduled",
      dueDate: due,
      intervalMonths: e.intervalMonths,
      detail: { source: e, projected: true },
    });
  }
  return out;
}
