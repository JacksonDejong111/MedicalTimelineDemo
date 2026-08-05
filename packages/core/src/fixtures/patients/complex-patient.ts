/**
 * EXTREME stress-case fixture: "cx" — Walter Osei-Bonsu, ~68yo, multi-morbidity, 25-year record.
 *
 * Deliberately dense enough to break naive timeline layouts: 12 problems, 40 overlapping
 * medications, ~210 lab results across 6 analytes, 4 encounters, ~40 vitals, forward-looking
 * screening/monitoring (some overdue), scheduled future work, and pinned clinician notes.
 *
 * Everything is generated with helper specs + loops (kept well under ~350 lines) and is fully
 * DETERMINISTIC — no Math.random / Date.now; all dates come from the relative helpers in ../dates
 * and all value variation is index math, so the mockup looks identical on every load.
 */
import type { PatientFixture, MedicalEvent, Encounter, ClinicalNote, VitalReading } from "../../data/types";
import { daysAgo, daysAhead, monthsAgo, monthsAhead, yearsAgo, shift } from "../dates";

// Sub-types pulled off MedicalEvent so we can annotate spec rows without extra imports.
type Region = NonNullable<MedicalEvent["bodyRegion"]>;
type Cat = MedicalEvent["category"];
type Vals = NonNullable<MedicalEvent["values"]>;
type Atts = NonNullable<MedicalEvent["attachments"]>;
type Stat = NonNullable<MedicalEvent["status"]>;

const PROVIDER = "Dr. Nadia Farouk";

const patient: PatientFixture["patient"] = {
  id: "cx",
  name: "Walter Osei-Bonsu",
  dob: "1957-02-09",
  sex: "male",
  bloodType: "B+",
  allergies: ["Sulfa drugs", "Contrast dye"],
  conditions: [
    "Chronic kidney disease (Stage 3)",
    "Heart failure",
    "Type 2 Diabetes",
    "Atrial fibrillation",
    "COPD",
  ],
  primaryProvider: PROVIDER,
  lastSeen: monthsAgo(1),
};

const events: MedicalEvent[] = [];

// ── Milestone ────────────────────────────────────────────────────────────────
events.push({
  id: "cx-birth",
  patientId: "cx",
  date: "1957-02-09",
  category: "milestone",
  title: "Born",
  summary: "Born in Kumasi, Ghana; immigrated to the US in 1981.",
  bodyRegion: "blood_systemic",
});

// ── 12 problems (2 resolved) ──────────────────────────────────────────────────
const problems: { title: string; summary: string; region: Region; startYearsAgo: number; endYearsAgo?: number; values?: Vals }[] = [
  { title: "Hypertension", summary: "Long-standing essential hypertension.", region: "chest_heart", startYearsAgo: 24, values: [{ label: "Blood pressure", value: "156/94 mmHg", refRange: "<130/80" }] },
  { title: "Type 2 Diabetes", summary: "Insulin-requiring type 2 diabetes with complications.", region: "blood_systemic", startYearsAgo: 20, values: [{ label: "HbA1c", value: "8.1 %", refRange: "<7.0" }] },
  { title: "Hyperlipidemia", summary: "Mixed dyslipidaemia on statin therapy.", region: "blood_systemic", startYearsAgo: 19, values: [{ label: "LDL", value: "172 mg/dL", refRange: "<100" }] },
  { title: "Gout", summary: "Recurrent podagra; on urate-lowering therapy.", region: "feet", startYearsAgo: 16, values: [{ label: "Uric acid", value: "9.4 mg/dL", refRange: "<6.8" }] },
  { title: "Osteoarthritis (knee)", summary: "End-stage right knee OA; resolved by arthroplasty.", region: "legs", startYearsAgo: 15, endYearsAgo: 6 },
  { title: "COPD", summary: "Moderate-to-severe airflow obstruction; ex-smoker.", region: "lungs", startYearsAgo: 12, values: [{ label: "FEV1", value: "48 % predicted", refRange: ">80 %" }] },
  { title: "Chronic kidney disease (Stage 3)", summary: "Diabetic/hypertensive nephropathy, stage 3a–3b.", region: "kidneys", startYearsAgo: 10, values: [{ label: "eGFR", value: "48 mL/min", refRange: ">60" }] },
  { title: "Benign prostatic hyperplasia", summary: "Lower urinary tract symptoms on combination therapy.", region: "abdomen_stomach", startYearsAgo: 9 },
  { title: "Atrial fibrillation", summary: "Persistent AFib; anticoagulated and rate-controlled.", region: "chest_heart", startYearsAgo: 7 },
  { title: "Heart failure (HFrEF)", summary: "Ischemic cardiomyopathy, LVEF 35%.", region: "chest_heart", startYearsAgo: 5, values: [{ label: "LVEF", value: "35 %", refRange: ">50 %" }] },
  { title: "Anemia of CKD", summary: "Normocytic anemia; corrected with ESA and iron.", region: "blood_systemic", startYearsAgo: 4, endYearsAgo: 1, values: [{ label: "Hemoglobin", value: "9.8 g/dL", refRange: "13.5–17.5" }] },
  { title: "Peripheral neuropathy", summary: "Symmetric diabetic sensorimotor neuropathy.", region: "legs", startYearsAgo: 3 },
];
problems.forEach((p, i) => {
  const ev: MedicalEvent = {
    id: `cx-dx${i + 1}`,
    patientId: "cx",
    date: yearsAgo(p.startYearsAgo),
    category: "diagnosis",
    title: p.title,
    summary: p.summary,
    bodyRegion: p.region,
    provider: PROVIDER,
  };
  if (p.endYearsAgo !== undefined) ev.endDate = yearsAgo(p.endYearsAgo);
  if (p.values) ev.values = p.values;
  events.push(ev);
});

// ── 40 medications (25 ongoing incl. 4 overdue refills, 15 ended) ─────────────
const meds: { name: string; startYearsAgo: number; durationYears?: number; region: Region; use: string }[] = [
  { name: "Hydrochlorothiazide 25mg", startYearsAgo: 24, durationYears: 8, region: "chest_heart", use: "Thiazide diuretic for early hypertension; later replaced." },
  { name: "Lisinopril 20mg", startYearsAgo: 22, durationYears: 9, region: "kidneys", use: "ACE inhibitor; switched to an ARB after cough." },
  { name: "Losartan 100mg", startYearsAgo: 13, region: "kidneys", use: "ARB for hypertension and renal protection." },
  { name: "Metformin 1000mg", startYearsAgo: 20, region: "blood_systemic", use: "First-line therapy for type 2 diabetes." },
  { name: "Glipizide 10mg", startYearsAgo: 18, durationYears: 6, region: "blood_systemic", use: "Sulfonylurea; stopped for hypoglycaemia." },
  { name: "Atorvastatin 40mg", startYearsAgo: 19, durationYears: 7, region: "chest_heart", use: "Statin; switched for muscle aches." },
  { name: "Rosuvastatin 20mg", startYearsAgo: 12, region: "chest_heart", use: "High-intensity statin for cardiovascular risk." },
  { name: "Aspirin 81mg", startYearsAgo: 19, region: "blood_systemic", use: "Antiplatelet for cardiovascular prevention." },
  { name: "Allopurinol 300mg", startYearsAgo: 16, region: "feet", use: "Urate-lowering therapy to prevent gout flares." },
  { name: "Colchicine 0.6mg", startYearsAgo: 16, durationYears: 1, region: "feet", use: "Short course for an acute gout flare." },
  { name: "Naproxen 500mg", startYearsAgo: 15, durationYears: 9, region: "legs", use: "NSAID for knee osteoarthritis; stopped for CKD." },
  { name: "Tiotropium (Spiriva)", startYearsAgo: 12, region: "lungs", use: "Long-acting bronchodilator for COPD." },
  { name: "Albuterol inhaler", startYearsAgo: 12, region: "lungs", use: "Short-acting rescue inhaler." },
  { name: "Fluticasone/Salmeterol (Advair)", startYearsAgo: 11, region: "lungs", use: "Inhaled steroid/LABA for COPD control." },
  { name: "Furosemide 40mg", startYearsAgo: 5, region: "kidneys", use: "Loop diuretic for heart-failure congestion." },
  { name: "Carvedilol 25mg", startYearsAgo: 5, region: "chest_heart", use: "Beta-blocker for HFrEF." },
  { name: "Sacubitril/Valsartan (Entresto)", startYearsAgo: 4, region: "chest_heart", use: "ARNI for heart failure with reduced EF." },
  { name: "Spironolactone 25mg", startYearsAgo: 4, region: "kidneys", use: "Aldosterone antagonist for heart failure." },
  { name: "Metoprolol 50mg", startYearsAgo: 7, durationYears: 3, region: "chest_heart", use: "Rate control for AFib; switched to carvedilol." },
  { name: "Diltiazem 120mg", startYearsAgo: 7, durationYears: 2, region: "chest_heart", use: "Rate control; stopped as heart failure progressed." },
  { name: "Apixaban 5mg", startYearsAgo: 7, region: "blood_systemic", use: "Anticoagulant for stroke prevention in AFib." },
  { name: "Warfarin 5mg", startYearsAgo: 7, durationYears: 1, region: "blood_systemic", use: "Initial anticoagulant; switched to apixaban." },
  { name: "Insulin glargine", startYearsAgo: 8, region: "blood_systemic", use: "Basal insulin for diabetes." },
  { name: "Insulin aspart", startYearsAgo: 6, region: "blood_systemic", use: "Mealtime insulin for diabetes." },
  { name: "Empagliflozin 10mg", startYearsAgo: 3, region: "kidneys", use: "SGLT2 inhibitor for diabetes, HF and CKD." },
  { name: "Sitagliptin 100mg", startYearsAgo: 9, durationYears: 5, region: "blood_systemic", use: "DPP-4 inhibitor; stopped when SGLT2i started." },
  { name: "Gabapentin 300mg", startYearsAgo: 3, region: "legs", use: "Neuropathic pain from peripheral neuropathy." },
  { name: "Pregabalin 75mg", startYearsAgo: 3, durationYears: 1, region: "legs", use: "Neuropathy trial; poorly tolerated." },
  { name: "Tamsulosin 0.4mg", startYearsAgo: 9, region: "abdomen_stomach", use: "Alpha-blocker for benign prostatic hyperplasia." },
  { name: "Finasteride 5mg", startYearsAgo: 8, region: "abdomen_stomach", use: "5-alpha-reductase inhibitor for BPH." },
  { name: "Epoetin alfa", startYearsAgo: 4, durationYears: 3, region: "blood_systemic", use: "ESA for anemia of CKD; stopped once corrected." },
  { name: "Ferrous sulfate 325mg", startYearsAgo: 4, region: "blood_systemic", use: "Oral iron for anemia." },
  { name: "Cholecalciferol 2000IU", startYearsAgo: 6, region: "blood_systemic", use: "Vitamin D supplementation." },
  { name: "Calcium acetate 667mg", startYearsAgo: 3, region: "kidneys", use: "Phosphate binder for CKD." },
  { name: "Sodium bicarbonate 650mg", startYearsAgo: 2, region: "kidneys", use: "Corrects the metabolic acidosis of CKD." },
  { name: "Amlodipine 5mg", startYearsAgo: 10, durationYears: 4, region: "chest_heart", use: "Calcium-channel blocker; stopped for ankle edema." },
  { name: "Isosorbide mononitrate 30mg", startYearsAgo: 5, region: "chest_heart", use: "Nitrate for angina and afterload reduction." },
  { name: "Digoxin 0.125mg", startYearsAgo: 6, durationYears: 2, region: "chest_heart", use: "AFib/HF adjunct; stopped for renal clearance." },
  { name: "Omeprazole 20mg", startYearsAgo: 11, region: "abdomen_stomach", use: "PPI for reflux and gastroprotection." },
  { name: "Prednisone 10mg", startYearsAgo: 2, durationYears: 1, region: "lungs", use: "Tapering course for a COPD exacerbation." },
];
let ongoingSeen = 0;
const overduePicks = new Set<number>([2, 5, 8, 11]); // 4 ongoing meds get a past refillThrough
meds.forEach((m, i) => {
  const ev: MedicalEvent = {
    id: `cx-m${i + 1}`,
    patientId: "cx",
    date: yearsAgo(m.startYearsAgo),
    category: "medication",
    title: m.name,
    summary: m.use,
    bodyRegion: m.region,
    provider: PROVIDER,
  };
  if (m.durationYears !== undefined) {
    ev.endDate = yearsAgo(m.startYearsAgo - m.durationYears);
  } else {
    ongoingSeen += 1;
    ev.refillThrough = overduePicks.has(ongoingSeen)
      ? monthsAgo(1 + (ongoingSeen % 3)) // overdue: refill runway already exhausted
      : monthsAhead(3 + (ongoingSeen % 9)); // active: future runway
  }
  events.push(ev);
});

// ── ~210 lab results across 6 analytes (35 each over ~25 years) ───────────────
const analytes: { key: string; label: string; unit: string; ref: string; base: number; step: number; region: Region }[] = [
  { key: "hba1c", label: "HbA1c", unit: "%", ref: "<7.0", base: 7.4, step: 0.3, region: "blood_systemic" },
  { key: "egfr", label: "eGFR", unit: "mL/min", ref: ">60", base: 44, step: 4, region: "kidneys" },
  { key: "creatinine", label: "Creatinine", unit: "mg/dL", ref: "0.7–1.3", base: 1.6, step: 0.2, region: "kidneys" },
  { key: "potassium", label: "Potassium", unit: "mmol/L", ref: "3.5–5.1", base: 4.6, step: 0.3, region: "blood_systemic" },
  { key: "hemoglobin", label: "Hemoglobin", unit: "g/dL", ref: "13.5–17.5", base: 10.9, step: 0.6, region: "blood_systemic" },
  { key: "bnp", label: "BNP", unit: "pg/mL", ref: "<100", base: 320, step: 40, region: "chest_heart" },
];
const N_LAB = 35;
analytes.forEach((a) => {
  for (let i = 0; i < N_LAB; i += 1) {
    const variation = ((i % 7) - 3) * a.step; // deterministic sawtooth, no random
    const value = a.base + variation;
    const monthsBack = 2 + Math.round(((N_LAB - 1 - i) * 298) / (N_LAB - 1)); // spread ~2..300 months
    events.push({
      id: `cx-lab-${a.key}-${i + 1}`,
      patientId: "cx",
      date: monthsAgo(monthsBack),
      category: "bloodwork",
      title: a.label,
      summary: `${a.label} monitoring result.`,
      bodyRegion: a.region,
      provider: PROVIDER,
      values: [{ label: a.label, value: `${value.toFixed(1)} ${a.unit}`, refRange: a.ref }],
    });
  }
});

// ── A few procedures / imaging (attachments on 3) ─────────────────────────────
const procs: { id: string; cat: Cat; startYearsAgo: number; title: string; summary: string; region: Region; atts?: Atts }[] = [
  { id: "cx-proc-echo", cat: "imaging", startYearsAgo: 5, title: "Echocardiogram", summary: "LVEF 35%; moderate global systolic dysfunction (HFrEF).", region: "chest_heart", atts: [{ id: "cx-proc-echo-r", label: "Echo report", type: "report" }] },
  { id: "cx-proc-cath", cat: "procedure", startYearsAgo: 5, title: "Cardiac catheterization", summary: "Non-obstructive coronaries; ischemic cardiomyopathy workup.", region: "chest_heart", atts: [{ id: "cx-proc-cath-r", label: "Cath report", type: "report" }, { id: "cx-proc-cath-i", label: "Angiogram image", type: "image" }] },
  { id: "cx-proc-colo", cat: "procedure", startYearsAgo: 8, title: "Colonoscopy", summary: "Two tubular adenomas removed; surveillance in 3 years.", region: "abdomen_stomach", atts: [{ id: "cx-proc-colo-s", label: "Procedure summary", type: "summary" }] },
  { id: "cx-proc-tkr", cat: "procedure", startYearsAgo: 6, title: "Total knee replacement (right)", summary: "Right TKA for end-stage osteoarthritis; uncomplicated.", region: "legs" },
  { id: "cx-proc-ct", cat: "imaging", startYearsAgo: 9, title: "Chest CT", summary: "Emphysematous changes; no pulmonary nodules.", region: "lungs" },
  { id: "cx-proc-us", cat: "imaging", startYearsAgo: 10, title: "Renal ultrasound", summary: "Bilaterally small, echogenic kidneys consistent with CKD.", region: "kidneys" },
];
procs.forEach((p) => {
  const ev: MedicalEvent = {
    id: p.id,
    patientId: "cx",
    date: yearsAgo(p.startYearsAgo),
    category: p.cat,
    title: p.title,
    summary: p.summary,
    bodyRegion: p.region,
    provider: PROVIDER,
    location: "Mercy General",
  };
  if (p.atts) ev.attachments = p.atts;
  events.push(ev);
});

// ── 3 inpatient admissions + 1 ED (with discharge-summary events) ─────────────
const adm: { id: string; label: string; startYearsAgo: number; days: number; dcId: string; region: Region }[] = [
  { id: "cx-enc1", label: "CHF exacerbation", startYearsAgo: 5, days: 5, dcId: "cx-dc1", region: "chest_heart" },
  { id: "cx-enc2", label: "Pneumonia (right lower lobe)", startYearsAgo: 9, days: 4, dcId: "cx-dc2", region: "lungs" },
  { id: "cx-enc3", label: "Atrial fibrillation with RVR", startYearsAgo: 7, days: 3, dcId: "cx-dc3", region: "chest_heart" },
];
const encounters: Encounter[] = [];
const dischargeDates: Record<string, string> = {};
adm.forEach((a) => {
  const start = yearsAgo(a.startYearsAgo);
  const end = shift(new Date(start), { days: a.days });
  dischargeDates[a.dcId] = end;
  encounters.push({ id: a.id, patientId: "cx", label: a.label, start, end, kind: "inpatient" });
  events.push({
    id: a.dcId,
    patientId: "cx",
    date: end,
    category: "visit",
    title: `Discharge — ${a.label}`,
    summary: `${a.label}: inpatient stay with medication changes at discharge.`,
    bodyRegion: a.region,
    provider: PROVIDER,
    location: "Mercy General",
    attachments: [{ id: `${a.dcId}-att`, label: "Discharge summary", type: "summary" }],
  });
});
const edStart = monthsAgo(14);
encounters.push({ id: "cx-enc4", patientId: "cx", label: "ED — hyperkalemia", start: edStart, end: shift(new Date(edStart), { days: 2 }), kind: "ed" });

// ── Forward-looking screening / monitoring (some overdue) ─────────────────────
const monitors: { id: string; cat: Cat; title: string; summary: string; region: Region; lastMonthsAgo: number; intervalMonths: number; due: string; status: Stat }[] = [
  { id: "cx-mon-a1c", cat: "bloodwork", title: "HbA1c monitoring", summary: "Quarterly glycaemic-control check.", region: "blood_systemic", lastMonthsAgo: 4, intervalMonths: 3, due: daysAgo(14), status: "overdue" },
  { id: "cx-mon-renal", cat: "bloodwork", title: "Renal function panel", summary: "eGFR and potassium surveillance on diuretics.", region: "kidneys", lastMonthsAgo: 2, intervalMonths: 3, due: daysAhead(21), status: "due" },
  { id: "cx-mon-echo", cat: "imaging", title: "Surveillance echocardiogram", summary: "Annual reassessment of ejection fraction.", region: "chest_heart", lastMonthsAgo: 13, intervalMonths: 12, due: monthsAgo(1), status: "overdue" },
  { id: "cx-mon-foot", cat: "visit", title: "Diabetic foot examination", summary: "Annual neuropathy and pedal-pulse check.", region: "feet", lastMonthsAgo: 10, intervalMonths: 12, due: monthsAhead(2), status: "due" },
  { id: "cx-mon-colo", cat: "procedure", title: "Surveillance colonoscopy", summary: "Three-year interval after adenoma removal.", region: "abdomen_stomach", lastMonthsAgo: 33, intervalMonths: 36, due: daysAgo(60), status: "overdue" },
  { id: "cx-mon-flu", cat: "immunization", title: "Influenza vaccine", summary: "Annual seasonal influenza vaccination.", region: "arms", lastMonthsAgo: 11, intervalMonths: 12, due: monthsAhead(1), status: "due" },
];
monitors.forEach((m) => {
  events.push({
    id: m.id,
    patientId: "cx",
    date: monthsAgo(m.lastMonthsAgo),
    category: m.cat,
    title: m.title,
    summary: m.summary,
    bodyRegion: m.region,
    provider: PROVIDER,
    intervalMonths: m.intervalMonths,
    dueDate: m.due,
    status: m.status,
  });
});

// ── Scheduled future work ─────────────────────────────────────────────────────
events.push({
  id: "cx-appt-neph",
  patientId: "cx",
  date: monthsAhead(1),
  category: "visit",
  title: "Nephrology follow-up",
  summary: "CKD progression review and dialysis-access planning.",
  bodyRegion: "kidneys",
  provider: "Dr. Omar Haddad",
  location: "Desert Nephrology",
  status: "scheduled",
});
events.push({
  id: "cx-appt-cardio",
  patientId: "cx",
  date: monthsAhead(3),
  category: "procedure",
  title: "Elective DC cardioversion",
  summary: "Planned rhythm control for persistent atrial fibrillation.",
  bodyRegion: "chest_heart",
  provider: PROVIDER,
  location: "Mercy General",
  status: "scheduled",
});

// ── Annual influenza immunizations (12) ───────────────────────────────────────
for (let y = 13; y >= 2; y -= 1) {
  events.push({
    id: `cx-flu-${y}`,
    patientId: "cx",
    date: yearsAgo(y),
    category: "immunization",
    title: "Influenza vaccine",
    summary: `Seasonal influenza vaccination (${y} years ago).`,
    bodyRegion: "arms",
    provider: PROVIDER,
  });
}

// ── ~40 vitals over the record (quarterly-ish), deterministic variation ───────
const vitals: VitalReading[] = [];
const N_VIT = 40;
for (let i = 0; i < N_VIT; i += 1) {
  const monthsBack = 2 + Math.round(((N_VIT - 1 - i) * 298) / (N_VIT - 1));
  const weight = 92 + (i % 8); // fluid-shifting 92→99 kg
  vitals.push({
    date: monthsAgo(monthsBack),
    systolic: 130 + ((i * 13) % 34), // hypertensive, variable 130–163
    diastolic: 78 + ((i * 5) % 18), // 78–95
    weight,
    bmi: Number((weight / (1.78 * 1.78)).toFixed(1)),
  });
}

// ── Clinician notes (2 pinned to real event ids) ──────────────────────────────
const notes: ClinicalNote[] = [
  { id: "cx-n1", patientId: "cx", date: dischargeDates["cx-dc1"], author: PROVIDER, body: "Admitted with decompensated HFrEF; diuresed 6 kg. Uptitrated Entresto and added spironolactone. Strict fluid restriction on discharge.", pinnedToEventId: "cx-dc1" },
  { id: "cx-n2", patientId: "cx", date: yearsAgo(10), author: "Dr. Omar Haddad", body: "CKD stage 3 confirmed. Nephroprotection with ARB + SGLT2i; AVOID NSAIDs and iodinated contrast. Monitor eGFR/K+ every 3 months.", pinnedToEventId: "cx-dx7" },
  { id: "cx-n3", patientId: "cx", date: monthsAgo(1), author: PROVIDER, body: "Polypharmacy review: 25 active medications, renal dosing verified. Several refills overdue — patient to reconcile with pharmacy before next visit." },
  { id: "cx-n4", patientId: "cx", date: daysAgo(14), author: "Nurse P. Adeyemi", body: "Home BP log persistently hypertensive (150s/90s). Reinforced low-sodium diet and daily weights; escalate if weight up >2 kg." },
  { id: "cx-n5", patientId: "cx", date: monthsAgo(6), author: "Dr. Grace Lin", body: "COPD stable on triple inhaled therapy; one exacerbation last winter requiring a prednisone taper. Influenza and pneumococcal vaccination reinforced." },
];

export const complexPatient: PatientFixture = { patient, events, encounters, notes, vitals };
