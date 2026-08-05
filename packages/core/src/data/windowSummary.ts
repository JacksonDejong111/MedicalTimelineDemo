import type { EventCategory, MedicalEvent, Patient } from "./types";
import { DURATION_CATEGORIES } from "./categories";

/**
 * A deterministic ~3-sentence summary of the patient's activity WITHIN the timeline's current viewing
 * window (already filtered). It analyzes the in-view events — how many, over what period, what kinds,
 * and anything notable — so a clinician gets a plain-language read on the visible span without scanning
 * the chart. Not AI; purely rule-based from the event data, so it always traces to the record.
 */

type Lang = "en" | "es";

const NOUN: Record<EventCategory, { en: string; es: string }> = {
  diagnosis: { en: "diagnoses", es: "diagnósticos" },
  medication: { en: "medications", es: "medicamentos" },
  bloodwork: { en: "lab tests", es: "análisis" },
  treatment: { en: "treatments", es: "tratamientos" },
  procedure: { en: "procedures", es: "procedimientos" },
  imaging: { en: "imaging studies", es: "estudios de imagen" },
  immunization: { en: "immunizations", es: "vacunas" },
  visit: { en: "visits", es: "consultas" },
  milestone: { en: "milestones", es: "hitos" },
};

const monthYear = (ms: number, lang: Lang): string =>
  new Date(ms).toLocaleDateString(lang === "es" ? "es-ES" : "en-US", { year: "numeric", month: "short" });

const joinList = (items: string[], en: boolean): string => {
  if (items.length <= 1) return items[0] ?? "";
  const and = en ? "and" : "y";
  return `${items.slice(0, -1).join(", ")} ${and} ${items[items.length - 1]}`;
};

/** The ms interval an event occupies (points are instantaneous; duration events span to end/today). */
export function eventInterval(e: MedicalEvent, todayMs: number): [number, number] {
  const s = new Date(e.date).getTime();
  if (!DURATION_CATEGORIES.has(e.category)) return [s, s];
  const end = e.endDate ? new Date(e.endDate).getTime() : todayMs;
  return [s, Math.max(s, end)];
}

/** Events (from the current patient, already filter-matched) that overlap the window [startMs, endMs]. */
export function eventsInWindow(events: MedicalEvent[], startMs: number, endMs: number, todayMs: number): MedicalEvent[] {
  return events.filter((e) => {
    const [s, en] = eventInterval(e, todayMs);
    return s <= endMs && en >= startMs;
  });
}

export function summarizeWindow(
  events: MedicalEvent[],
  startMs: number,
  endMs: number,
  patient: Patient,
  lang: Lang,
  filtered: boolean,
): string {
  const en = lang !== "es";
  const name = patient.name;
  const period = `${monthYear(startMs, lang)}–${monthYear(endMs, lang)}`;

  if (events.length === 0) {
    return en
      ? `No ${filtered ? "matching " : ""}activity is recorded for ${name} in the viewed period (${period}). Pan or widen the window — or clear filters — to see more.`
      : `No hay actividad ${filtered ? "que coincida " : ""}registrada para ${name} en el periodo mostrado (${period}). Desplaza o amplía la ventana —o quita los filtros— para ver más.`;
  }

  const n = events.length;
  const counts = new Map<EventCategory, number>();
  for (const e of events) counts.set(e.category, (counts.get(e.category) ?? 0) + 1);
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const noun = (c: EventCategory) => (en ? NOUN[c].en : NOUN[c].es);

  const dates = events.map((e) => new Date(e.date).getTime()).sort((a, b) => a - b);
  const firstMs = dates[0];
  const lastMs = dates[dates.length - 1];

  const months = Math.max(1, (endMs - startMs) / (30.44 * 86_400_000));
  const perMonth = n / months;
  const levelEn = perMonth >= 6 ? "high" : perMonth >= 2.5 ? "moderate" : "light";
  const levelEs = perMonth >= 6 ? "alta" : perMonth >= 2.5 ? "moderada" : "baja";

  // Sentence 1 — period + volume.
  const s1 = en
    ? `Between ${monthYear(firstMs, lang)} and ${monthYear(lastMs, lang)}, ${name} has ${n} ${filtered ? "matching " : ""}event${n === 1 ? "" : "s"} in view.`
    : `Entre ${monthYear(firstMs, lang)} y ${monthYear(lastMs, lang)}, ${name} tiene ${n} evento${n === 1 ? "" : "s"}${filtered ? " que coinciden" : ""} a la vista.`;

  // Sentence 2 — what they are (top categories by count).
  const top = sorted.slice(0, 3).map(([c, ct]) => `${noun(c)} (${ct})`);
  const s2 = en ? `These are mostly ${joinList(top, en)}.` : `Se trata sobre todo de ${joinList(top, en)}.`;

  // Sentence 3 — clinically notable counts + overall activity level.
  const notable: string[] = [];
  const dx = counts.get("diagnosis") ?? 0;
  const meds = counts.get("medication") ?? 0;
  const procs = counts.get("procedure") ?? 0;
  const img = counts.get("imaging") ?? 0;
  if (dx > 0) notable.push(en ? `${dx} diagnos${dx === 1 ? "is" : "es"}` : `${dx} diagnóstico${dx === 1 ? "" : "s"}`);
  if (meds > 0) notable.push(en ? `${meds} medication${meds === 1 ? "" : "s"}` : `${meds} medicamento${meds === 1 ? "" : "s"}`);
  if (procs > 0) notable.push(en ? `${procs} procedure${procs === 1 ? "" : "s"}` : `${procs} procedimiento${procs === 1 ? "" : "s"}`);
  if (img > 0) notable.push(en ? `${img} imaging stud${img === 1 ? "y" : "ies"}` : `${img} estudio${img === 1 ? "" : "s"} de imagen`);
  const notablePhrase = notable.length
    ? en
      ? `, including ${joinList(notable, en)}`
      : `, incluyendo ${joinList(notable, en)}`
    : "";
  const s3 = en
    ? `Overall, a ${levelEn}-activity period${notablePhrase}.`
    : `En conjunto, un periodo de actividad ${levelEs}${notablePhrase}.`;

  return `${s1} ${s2} ${s3}`;
}
