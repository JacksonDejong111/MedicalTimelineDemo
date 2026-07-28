import type { MedicalEvent, Patient } from "./types";
import { parseValue, parseRef } from "../timeline/adapt";
import { departmentsForEvent, DEPARTMENT_LABEL, type Department } from "./departments";

/**
 * Specialty-brief engine. Split into two halves so an LLM can be put "on a leash":
 *  1. `extractFacts` — the GROUNDING. Reads the structured record → a typed facts object + the set
 *     of valid source-event ids + the deterministic safety flags. This is authoritative.
 *  2. composition — `composeRulesBrief` turns facts into a brief with a template summary. The LLM
 *     provider (see briefProvider.ts) reuses the SAME facts + `structuredFlags`, and only replaces
 *     the narrative + adds soft suggestions, which are citation-verified against `validIds`.
 * Deterministic, cited, no hallucination on this side. TODO: real model for the narrative layer.
 */

export type Severity = "warning" | "caution" | "info";
export type FlagOrigin = "rules" | "ai";

export interface AiFlag {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  sourceIds: string[];
  origin: FlagOrigin;
}
export interface AiChip {
  label: string;
  value: string;
  abnormal: boolean;
  sourceId?: string;
}
export interface AiBrief {
  department: Department;
  label: string;
  summary: string;
  chips: AiChip[];
  flags: AiFlag[];
  noteText: string;
  empty: boolean;
}

type Focus = "procedural" | "chronic" | "screening" | "lab";
interface FactEvent {
  id: string;
  title: string;
  due?: string;
}
interface FactAnalyte {
  label: string;
  last: string;
  first: string;
  ref?: string;
  abnormal: boolean;
  trend: "up" | "down" | null;
  sourceId: string;
}
export interface BriefFacts {
  dept: Department;
  label: string;
  focus: Focus;
  ageSex: string;
  problems: FactEvent[];
  meds: FactEvent[];
  studies: { id: string; title: string; year: number }[];
  overdue: FactEvent[];
  due: FactEvent[];
  analytes: FactAnalyte[];
  lastActivity: number;
  safety: AiFlag[];
  validIds: Set<string>;
  empty: boolean;
}

const YEAR_MS = 365.25 * 24 * 3600 * 1000;
const ms = (iso: string) => new Date(iso).getTime();
const yearOf = (iso: string) => new Date(iso).getFullYear();

const FOCUS: Record<Department, Focus> = {
  "primary-care": "screening",
  radiology: "procedural",
  laboratory: "lab",
  cardiology: "chronic",
  endocrinology: "chronic",
  nephrology: "chronic",
  pulmonology: "chronic",
  gastroenterology: "procedural",
  neurology: "chronic",
  ophthalmology: "chronic",
  hematology: "chronic",
  rheumatology: "chronic",
  urology: "chronic",
  orthopedics: "procedural",
  dermatology: "chronic",
};

const isAbnormal = (raw: string, ref?: string): boolean => {
  const p = parseValue(raw);
  const r = parseRef(ref);
  if (!p || !r) return false;
  return (r.low != null && p.value < r.low) || (r.high != null && p.value > r.high);
};
const fmtDate = (iso?: string): string => (iso ? new Date(iso).toLocaleDateString("en", { month: "short", year: "numeric" }) : "");
const fmtWhen = (t: number, todayMs: number): string => {
  const mo = (todayMs - t) / (YEAR_MS / 12);
  if (mo < 1.2) return "this month";
  if (mo < 18) return `${Math.round(mo)} mo ago`;
  return `in ${new Date(t).getFullYear()}`;
};

function latestNumeric(events: MedicalEvent[], re: RegExp): { num: number; id: string; raw: string } | null {
  let best: { num: number; id: string; raw: string; t: number } | null = null;
  for (const e of events)
    for (const v of e.values ?? []) {
      if (!re.test(v.label)) continue;
      const p = parseValue(v.value);
      if (!p) continue;
      const t = ms(e.date);
      if (!best || t > best.t) best = { num: p.value, id: e.id, raw: v.value, t };
    }
  return best;
}

/** THE GROUNDING: structured facts + deterministic safety flags + the set of citable event ids. */
export function extractFacts(patient: Patient, allEvents: MedicalEvent[], dept: Department, todayMs: number): BriefFacts {
  const label = DEPARTMENT_LABEL[dept];
  const inDept = allEvents.filter((e) => departmentsForEvent(e).has(dept));
  const past = (e: MedicalEvent) => ms(e.date) <= todayMs;

  const problems = inDept.filter((e) => e.category === "diagnosis" && !e.endDate).sort((a, b) => ms(a.date) - ms(b.date)).map((e) => ({ id: e.id, title: e.title }));
  const meds = inDept.filter((e) => e.category === "medication" && !e.endDate).map((e) => ({ id: e.id, title: e.title }));
  const studies = inDept
    .filter((e) => (e.category === "imaging" || e.category === "procedure") && past(e))
    .sort((a, b) => ms(b.date) - ms(a.date))
    .map((e) => ({ id: e.id, title: e.title, year: yearOf(e.date) }));
  const overdue = inDept.filter((e) => e.status === "overdue").map((e) => ({ id: e.id, title: e.title, due: fmtDate(e.dueDate) }));
  const due = inDept.filter((e) => e.status === "due").map((e) => ({ id: e.id, title: e.title, due: fmtDate(e.dueDate) }));

  const relLabels = new Set<string>();
  inDept.forEach((e) => e.values?.forEach((v) => parseValue(v.value) && relLabels.add(v.label)));
  const series = new Map<string, { t: number; num: number; raw: string; ref?: string; id: string }[]>();
  allEvents.forEach((e) =>
    e.values?.forEach((v) => {
      if (!relLabels.has(v.label)) return;
      const p = parseValue(v.value);
      if (!p) return;
      let a = series.get(v.label);
      if (!a) series.set(v.label, (a = []));
      a.push({ t: ms(e.date), num: p.value, raw: v.value, ref: v.refRange, id: e.id });
    }),
  );
  const analytes: FactAnalyte[] = [...series.entries()]
    .map(([lbl, pts]) => {
      pts.sort((a, b) => a.t - b.t);
      const first = pts[0];
      const last = pts[pts.length - 1];
      return {
        label: lbl,
        last: last.raw,
        first: first.raw,
        ref: last.ref,
        abnormal: isAbnormal(last.raw, last.ref),
        trend: pts.length >= 2 && first.num !== last.num ? ((last.num > first.num ? "up" : "down") as "up" | "down") : null,
        sourceId: last.id,
      };
    })
    .sort((a, b) => Number(b.abnormal) - Number(a.abnormal) || a.label.localeCompare(b.label));

  const lastActivity = Math.max(0, ...inDept.map((e) => ms(e.date)).filter((t) => t <= todayMs));

  // ---- deterministic safety rules (never delegated to the model) ----
  let n = 0;
  const safety: AiFlag[] = [];
  const push = (severity: Severity, title: string, detail: string, sourceIds: string[]) => safety.push({ id: `s${n++}`, severity, title, detail, sourceIds, origin: "rules" });
  const ongoing = allEvents.filter((e) => e.category === "medication" && !e.endDate);
  const egfr = latestNumeric(allEvents, /egfr/i);
  const ckd = allEvents.find((e) => e.category === "diagnosis" && !e.endDate && /\bckd\b|chronic kidney|renal (disease|impair|insuffic)/i.test(`${e.title} ${e.summary}`));
  const renalImpair = (egfr != null && egfr.num < 60) || !!ckd;
  const contrastAllergy = patient.allergies.some((a) => /contrast/i.test(a));
  const nsaid = ongoing.find((m) => /naproxen|ibuprofen|diclofenac|celecoxib|meloxicam|indomethacin|ketorolac|nsaid/i.test(m.title));
  const anticoag = ongoing.find((m) => /warfarin|apixaban|rivaroxaban|dabigatran|edoxaban|enoxaparin|heparin/i.test(m.title));
  if (dept === "radiology" && (contrastAllergy || renalImpair)) {
    const bits = [contrastAllergy ? "documented contrast-dye allergy" : "", renalImpair ? `reduced renal function${egfr ? ` (eGFR ${egfr.num})` : ""}` : ""].filter(Boolean);
    push("warning", "Contrast caution", `${bits.join(" and ")} — consider a non-contrast protocol, or premedicate + hydrate with nephrology input.`, [egfr?.id, ckd?.id].filter(Boolean) as string[]);
  }
  if (renalImpair && nsaid && (dept === "nephrology" || dept === "rheumatology" || dept === "primary-care")) {
    push("warning", "NSAID with renal impairment", `On ${nsaid.title} despite reduced renal function — review the NSAID (nephrotoxicity / AKI risk).`, [nsaid.id, egfr?.id, ckd?.id].filter(Boolean) as string[]);
  }
  if (anticoag && (dept === "radiology" || dept === "urology" || dept === "orthopedics" || dept === "gastroenterology")) {
    push("caution", "On anticoagulation", `On ${anticoag.title} — plan hold/bridge before any invasive procedure.`, [anticoag.id]);
  }

  return {
    dept,
    label,
    focus: FOCUS[dept],
    ageSex: `${Math.floor((todayMs - ms(patient.dob)) / YEAR_MS)}${patient.sex === "female" ? "F" : "M"}`,
    problems,
    meds,
    studies,
    overdue,
    due,
    analytes,
    lastActivity,
    safety,
    validIds: new Set(allEvents.map((e) => e.id)),
    empty: inDept.length === 0,
  };
}

const RANK: Record<Severity, number> = { warning: 0, caution: 1, info: 2 };

/** The DETERMINISTIC flags — structured facts + safety. Both providers use these unchanged. */
export function structuredFlags(f: BriefFacts): AiFlag[] {
  let n = 0;
  const out: AiFlag[] = [];
  const push = (severity: Severity, title: string, detail: string, sourceIds: string[]) => out.push({ id: `r${n++}`, severity, title, detail, sourceIds, origin: "rules" });
  f.overdue.forEach((e) => push("warning", `${e.title} overdue`, `Due ${e.due} — not yet completed.`, [e.id]));
  f.due.forEach((e) => push("caution", `${e.title} due`, `Scheduled/due ${e.due}.`, [e.id]));
  f.analytes
    .filter((a) => a.abnormal)
    .slice(0, 3)
    .forEach((a) => push("info", `${a.label} ${a.last} — outside range`, `Reference ${a.ref ?? "n/a"}${a.trend ? `; ${a.trend === "up" ? "trending up" : "trending down"} from ${a.first}.` : "."}`, [a.sourceId]));
  return [...out, ...f.safety];
}

export function sortFlags(flags: AiFlag[]): AiFlag[] {
  return [...flags].sort((a, b) => RANK[a.severity] - RANK[b.severity]).slice(0, 7);
}

export function chipsFrom(f: BriefFacts): AiChip[] {
  return f.analytes.slice(0, 4).map((a) => ({ label: a.label, value: a.last, abnormal: a.abnormal, sourceId: a.sourceId }));
}

/** Deterministic template narrative. */
export function rulesSummary(f: BriefFacts, todayMs: number): string {
  const list = (a: string[]) => a.join(", ");
  const p: string[] = [];
  p.push(`${f.ageSex}${f.problems.length ? ` with ${list(f.problems.slice(0, 3).map((x) => x.title))}` : ""}.`);
  if ((f.focus === "procedural" || f.dept === "radiology") && f.studies.length) p.push(`Prior ${f.dept === "radiology" ? "imaging" : "studies"}: ${list(f.studies.slice(0, 3).map((x) => `${x.title} (${x.year})`))}.`);
  if (f.focus === "chronic" || f.focus === "lab") {
    const key = f.analytes[0];
    if (key) p.push(`${key.label} ${key.last}${key.trend ? ` (${key.trend === "down" ? "↓" : "↑"} from ${key.first})` : ""}.`);
  }
  if ((f.focus === "chronic" || f.focus === "procedural") && f.meds.length) p.push(`On ${list(f.meds.slice(0, 4).map((m) => m.title))}.`);
  if (f.focus === "screening" && f.overdue.length + f.due.length > 0) p.push(`${f.overdue.length} overdue and ${f.due.length} due for follow-up.`);
  if (f.lastActivity > 0) p.push(`Last ${f.label.toLowerCase().replace(" / imaging", "")} activity ${fmtWhen(f.lastActivity, todayMs)}.`);
  return p.join(" ");
}

export function noteTextFrom(label: string, summary: string, flags: AiFlag[]): string {
  return `AI brief — ${label} (advisory, not verified):\n${summary}\n\nSuggested next steps:\n` + (flags.length ? flags.map((f) => `• ${f.title} — ${f.detail}`).join("\n") : "• None flagged.");
}

/** Deterministic ("rules") brief — the default provider. */
export function composeRulesBrief(f: BriefFacts, todayMs: number): AiBrief {
  const flags = sortFlags(structuredFlags(f));
  const summary = rulesSummary(f, todayMs);
  return { department: f.dept, label: f.label, summary, chips: chipsFrom(f), flags, noteText: noteTextFrom(f.label, summary, flags), empty: f.empty };
}
