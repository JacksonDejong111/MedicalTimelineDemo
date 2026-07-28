import type { MedicalEvent, Patient } from "./types";
import type { Department } from "./departments";
import {
  extractFacts,
  composeRulesBrief,
  structuredFlags,
  sortFlags,
  chipsFrom,
  noteTextFrom,
  type AiBrief,
  type AiFlag,
  type BriefFacts,
  type Severity,
} from "./aiBrief";

/**
 * The provider seam. `rulesProvider` is the deterministic engine. `llmProvider` is the "LLM on a
 * leash": it reuses the SAME grounding (extractFacts) + the SAME deterministic structured/safety
 * flags, and lets the model ONLY (a) rewrite the narrative and (b) add soft suggestions — which are
 * then citation-verified against the record and dropped if unsupported. The model call is stubbed
 * (`callModel`); swapping in a real Anthropic call is a one-function change (see the TODO there).
 */

export interface BriefTrace {
  provider: "rules" | "ai";
  factCount: number;
  suggested: number; // soft suggestions the model returned
  dropped: number; // …how many failed citation verification and were removed
}
export interface BriefResult {
  brief: AiBrief;
  trace: BriefTrace;
}
export interface BriefProvider {
  id: "rules" | "ai";
  label: string;
  run(patient: Patient, events: MedicalEvent[], dept: Department, todayMs: number): Promise<BriefResult>;
}

const factCount = (f: BriefFacts) => f.problems.length + f.meds.length + f.studies.length + f.overdue.length + f.due.length + f.analytes.length + f.safety.length;

export const rulesProvider: BriefProvider = {
  id: "rules",
  label: "Rules",
  async run(patient, events, dept, todayMs) {
    const f = extractFacts(patient, events, dept, todayMs);
    return { brief: composeRulesBrief(f, todayMs), trace: { provider: "rules", factCount: factCount(f), suggested: 0, dropped: 0 } };
  },
};

// ── the model's contract: narrative + soft suggestions, each citing event ids ──
interface ModelSuggestion {
  severity: Severity;
  title: string;
  detail: string;
  sourceIds: string[];
}
interface ModelOutput {
  narrative: string;
  suggestions: ModelSuggestion[];
}

/** The prompt we WOULD send a real model — facts only, cite ids, invent nothing. Kept for the swap. */
function buildPrompt(f: BriefFacts): string {
  const lines = [
    `Clinical summarizer for the ${f.label} service. Use ONLY the facts below. Every claim must cite event id(s). Invent nothing; if data is missing, say so.`,
    `Patient: ${f.ageSex}.`,
    f.problems.length ? `Active problems: ${f.problems.map((p) => `${p.title}[${p.id}]`).join(", ")}.` : "",
    f.meds.length ? `Current meds: ${f.meds.map((m) => `${m.title}[${m.id}]`).join(", ")}.` : "",
    f.studies.length ? `Prior studies: ${f.studies.map((s) => `${s.title} ${s.year}[${s.id}]`).join(", ")}.` : "",
    f.overdue.length ? `Overdue: ${f.overdue.map((e) => `${e.title}[${e.id}]`).join(", ")}.` : "",
    f.analytes.length ? `Labs: ${f.analytes.map((a) => `${a.label} ${a.last}${a.trend ? ` (from ${a.first})` : ""}[${a.sourceId}]`).join(", ")}.` : "",
    `Valid event ids: ${[...f.validIds].join(",")}`,
    `Return JSON {"narrative": string, "suggestions": [{"severity","title","detail","sourceIds"}]}.`,
  ];
  return lines.filter(Boolean).join("\n");
}

/**
 * STUB model call. Returns a plausible narrative + suggestions synthesised locally from the facts —
 * INCLUDING one suggestion with a bogus citation, so the verifier visibly catches it. Replace with:
 *
 *   const res = await fetch("/api/brief", { method:"POST", body: JSON.stringify({ prompt }) });
 *   return await res.json();   // server calls Anthropic messages API (model: "claude-sonnet-5"),
 *                              // system prompt = grounding rules, response_format = JSON.
 *
 * (Must run server-side: API key + PHI handling + a BAA. The client only ever sees verified output.)
 */
async function callModel(f: BriefFacts, _prompt: string): Promise<ModelOutput> {
  await new Promise((r) => setTimeout(r, 480)); // simulate network latency
  const and = (a: string[]) => (a.length <= 1 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
  const key = f.analytes[0];
  const person = `This ${f.ageSex.replace(/(\d+)([MF])/, (_m, n, s) => `${n}-year-old ${s === "F" ? "woman" : "man"}`)}`;

  // narrative (placeholder for a real model's prose)
  let narrative = `${person}${f.problems.length ? ` is managed for ${and(f.problems.map((p) => p.title.toLowerCase()))}` : " has no active problems on record for this service"}.`;
  if ((f.focus === "procedural" || f.dept === "radiology") && f.studies.length) {
    narrative += ` Prior imaging on file — most recently ${f.studies[0].title.toLowerCase()} (${f.studies[0].year})${f.studies.length > 1 ? `, preceded by ${f.studies[1].title.toLowerCase()} (${f.studies[1].year})` : ""}.`;
  }
  if (key) narrative += ` ${key.label} is ${key.abnormal ? "outside range at" : "currently"} ${key.last}${key.trend ? `, ${key.trend === "down" ? "down" : "up"} from ${key.first}` : ""}.`;
  if (f.meds.length) narrative += ` Current therapy includes ${and(f.meds.slice(0, 3).map((m) => m.title))}.`;
  if (f.safety.length) narrative += ` Note the ${f.safety[0].title.toLowerCase()} flagged below.`;

  // soft suggestions (the model's judgement layer)
  const suggestions: ModelSuggestion[] = [];
  if (f.studies.length) {
    const oldest = f.studies[f.studies.length - 1];
    suggestions.push({ severity: "info", title: "Compare with prior", detail: `Consider comparing any new study against the ${oldest.title.toLowerCase()} (${oldest.year}) for interval change.`, sourceIds: [oldest.id] });
  }
  if (key && !key.abnormal) {
    suggestions.push({ severity: "info", title: `${key.label} at goal`, detail: `${key.label} ${key.last} is within/near target — reasonable to continue current management and re-check per interval.`, sourceIds: [key.sourceId] });
  } else if (f.meds.length) {
    suggestions.push({ severity: "info", title: "Reconcile medications", detail: `Confirm ${f.meds[0].title} and the rest of the active list are still indicated.`, sourceIds: [f.meds[0].id] });
  }
  // …and one HALLUCINATED suggestion citing an id that isn't in the record — to be caught + dropped:
  suggestions.push({ severity: "caution", title: "Baseline study missing", detail: "No prior baseline on record — obtain one.", sourceIds: ["evt-not-in-record"] });

  return { narrative, suggestions };
}

export const llmProvider: BriefProvider = {
  id: "ai",
  label: "AI (grounded)",
  async run(patient, events, dept, todayMs) {
    const f = extractFacts(patient, events, dept, todayMs);
    const out = await callModel(f, buildPrompt(f));

    // ── the leash: verify every model citation against the real record; drop what it can't ground ──
    const verified: AiFlag[] = [];
    let dropped = 0;
    out.suggestions.forEach((s, i) => {
      const grounded = s.sourceIds.length > 0 && s.sourceIds.every((id) => f.validIds.has(id));
      if (grounded) verified.push({ id: `ai${i}`, severity: s.severity, title: s.title, detail: s.detail, sourceIds: s.sourceIds, origin: "ai" });
      else dropped++;
    });

    // deterministic structured + safety flags are kept AS-IS; verified AI suggestions are appended
    const flags = sortFlags([...structuredFlags(f), ...verified]);
    const summary = f.empty ? "" : out.narrative;
    return {
      brief: { department: dept, label: f.label, summary, chips: chipsFrom(f), flags, noteText: noteTextFrom(f.label, summary, flags), empty: f.empty },
      trace: { provider: "ai", factCount: factCount(f), suggested: out.suggestions.length, dropped },
    };
  },
};

export const PROVIDERS: BriefProvider[] = [rulesProvider, llmProvider];
