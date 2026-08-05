import type { PatientFixture, MedicalEvent, Encounter, ClinicalNote, VitalReading } from "../../data/types";
import { daysAgo, daysAhead, monthsAgo, monthsAhead, yearsAgo } from "../dates";

/**
 * Margaret Chen — 75yo F with long-standing type 2 diabetes, hypertension,
 * hyperlipidemia and diabetic retinopathy. A ~20-year record built to exercise
 * every lane: chronic problems, active medications (one refill overdue), lab
 * trends (A1c / LDL / eGFR), procedures with attachments, routine immunizations
 * and physicals, overdue + upcoming screenings, one scheduled visit, quarterly
 * vitals, an observation encounter and pinned clinician notes.
 *
 * Fake but internally consistent: diagnoses are followed by matching meds, labs
 * and follow-up, so filtering the timeline demonstrates real value.
 */

const PCP = "Dr. Alan Whitfield";
const EYE = "Dr. Susan Iyer";

const patient: PatientFixture["patient"] = {
  id: "mc",
  name: "Margaret Chen",
  dob: "1951-03-12",
  sex: "female",
  bloodType: "A+",
  allergies: ["Penicillin"],
  conditions: ["Type 2 Diabetes", "Hypertension", "Diabetic retinopathy"],
  primaryProvider: PCP,
  lastSeen: monthsAgo(2), // most recent annual physical (mc-e32)
};

const events: MedicalEvent[] = [
  // ---- Milestone ----
  {
    id: "mc-e1",
    patientId: "mc",
    date: "1951-03-12",
    category: "milestone",
    title: "Born",
    summary: "Born in San Francisco, CA.",
    bodyRegion: "blood_systemic",
  },

  // ---- Problems: four chronic diagnoses, all ongoing (no endDate) ----
  {
    id: "mc-e2",
    patientId: "mc",
    date: yearsAgo(23),
    category: "diagnosis",
    title: "Hypertension",
    summary: "Stage 1 hypertension found at a routine visit; managed with lifestyle and an ACE inhibitor.",
    bodyRegion: "chest_heart",
    provider: PCP,
  },
  {
    id: "mc-e3",
    patientId: "mc",
    date: yearsAgo(20),
    category: "diagnosis",
    title: "Type 2 Diabetes",
    summary: "Diagnosed after elevated fasting glucose and HbA1c; started on metformin.",
    bodyRegion: "blood_systemic",
    provider: PCP,
  },
  {
    id: "mc-e4",
    patientId: "mc",
    date: yearsAgo(17),
    category: "diagnosis",
    title: "Hyperlipidemia",
    summary: "Elevated LDL cholesterol on a routine lipid panel; statin therapy begun.",
    bodyRegion: "blood_systemic",
    provider: PCP,
  },
  {
    id: "mc-e5",
    patientId: "mc",
    date: yearsAgo(11),
    category: "diagnosis",
    title: "Diabetic retinopathy",
    summary: "Mild non-proliferative changes in both eyes; ongoing annual eye surveillance.",
    bodyRegion: "eyes",
    provider: EYE,
    location: "Bay Vision Center",
  },

  // ---- Active medications: refillThrough set; Lisinopril refill is OVERDUE ----
  {
    id: "mc-e6",
    patientId: "mc",
    date: yearsAgo(23),
    category: "medication",
    title: "Lisinopril 10mg",
    summary: "ACE inhibitor for blood pressure; once daily.",
    bodyRegion: "chest_heart",
    provider: PCP,
    refillThrough: daysAgo(20), // lapsed — refill overdue
  },
  // Metformin as two dose eras (same drug) — the timeline merges them into one continuous bar
  // with a dose-change marker between the 500mg and 1000mg segments.
  {
    id: "mc-e7",
    patientId: "mc",
    date: yearsAgo(20),
    endDate: yearsAgo(3),
    category: "medication",
    title: "Metformin 500mg",
    summary: "First-line therapy for type 2 diabetes; twice daily with meals.",
    bodyRegion: "blood_systemic",
    provider: PCP,
  },
  {
    id: "mc-e7b",
    patientId: "mc",
    date: yearsAgo(3),
    category: "medication",
    title: "Metformin 1000mg",
    summary: "Dose increased to 1000mg twice daily for tighter glycaemic control.",
    bodyRegion: "blood_systemic",
    provider: PCP,
    refillThrough: monthsAhead(2),
  },
  {
    id: "mc-e8",
    patientId: "mc",
    date: yearsAgo(17),
    category: "medication",
    title: "Atorvastatin 20mg",
    summary: "Statin to lower LDL and cardiovascular risk; once daily.",
    bodyRegion: "chest_heart",
    provider: PCP,
    refillThrough: monthsAhead(3),
  },

  // ---- Labs: HbA1c trend x4 (improving 7.8 % -> 6.9 %, target <7.0) ----
  {
    id: "mc-e9",
    patientId: "mc",
    date: yearsAgo(20),
    category: "bloodwork",
    title: "HbA1c",
    summary: "Baseline A1c at diabetes diagnosis; above target.",
    bodyRegion: "blood_systemic",
    provider: PCP,
    values: [{ label: "HbA1c", value: "7.8 %", refRange: "<7.0" }],
  },
  {
    id: "mc-e10",
    patientId: "mc",
    date: yearsAgo(14),
    category: "bloodwork",
    title: "HbA1c",
    summary: "Glycemic control improving on metformin and diet.",
    bodyRegion: "blood_systemic",
    provider: PCP,
    values: [{ label: "HbA1c", value: "7.4 %", refRange: "<7.0" }],
  },
  {
    id: "mc-e11",
    patientId: "mc",
    date: yearsAgo(6),
    category: "bloodwork",
    title: "HbA1c",
    summary: "Approaching target with continued lifestyle measures.",
    bodyRegion: "blood_systemic",
    provider: PCP,
    values: [{ label: "HbA1c", value: "7.1 %", refRange: "<7.0" }],
  },
  {
    id: "mc-e12",
    patientId: "mc",
    date: monthsAgo(3),
    category: "bloodwork",
    title: "HbA1c",
    summary: "At target; diabetes well controlled.",
    bodyRegion: "blood_systemic",
    provider: PCP,
    values: [{ label: "HbA1c", value: "6.9 %", refRange: "<7.0" }],
  },

  // ---- Labs: LDL trend x2 (165 -> 88 mg/dL on statin, target <100) ----
  {
    id: "mc-e13",
    patientId: "mc",
    date: yearsAgo(17),
    category: "bloodwork",
    title: "LDL cholesterol",
    summary: "Elevated LDL prompting statin therapy.",
    bodyRegion: "blood_systemic",
    provider: PCP,
    values: [{ label: "LDL", value: "165 mg/dL", refRange: "<100" }],
  },
  {
    id: "mc-e14",
    patientId: "mc",
    date: monthsAgo(11),
    category: "bloodwork",
    title: "LDL cholesterol",
    summary: "At goal on atorvastatin.",
    bodyRegion: "blood_systemic",
    provider: PCP,
    values: [{ label: "LDL", value: "88 mg/dL", refRange: "<100" }],
  },

  // ---- Labs: eGFR trend x2 (renal monitoring in diabetes, target >60) ----
  {
    id: "mc-e15",
    patientId: "mc",
    date: yearsAgo(5),
    category: "bloodwork",
    title: "Renal function (eGFR)",
    summary: "Kidney function monitored for diabetes; normal.",
    bodyRegion: "kidneys",
    provider: PCP,
    values: [{ label: "eGFR", value: "72 mL/min", refRange: ">60" }],
  },
  {
    id: "mc-e16",
    patientId: "mc",
    date: monthsAgo(6),
    category: "bloodwork",
    title: "Renal function (eGFR)",
    summary: "Stable renal function; no diabetic nephropathy.",
    bodyRegion: "kidneys",
    provider: PCP,
    values: [{ label: "eGFR", value: "66 mL/min", refRange: ">60" }],
  },

  // ---- Procedures / imaging (2); retinal exam and cataract op carry attachments ----
  {
    id: "mc-e17",
    patientId: "mc",
    date: yearsAgo(11),
    category: "imaging",
    title: "Dilated retinal exam",
    summary: "Fundus photography documenting microaneurysms; confirms mild retinopathy.",
    bodyRegion: "eyes",
    provider: EYE,
    location: "Bay Vision Center",
    attachments: [{ id: "mc-a1", label: "Retinal imaging report", type: "report" }],
  },
  {
    id: "mc-e18",
    patientId: "mc",
    date: yearsAgo(8),
    category: "procedure",
    title: "Cataract surgery (right eye)",
    summary: "Phacoemulsification with intraocular lens implant; uncomplicated.",
    bodyRegion: "eyes",
    provider: EYE,
    location: "Bay Vision Surgical",
    attachments: [{ id: "mc-a2", label: "Operative summary", type: "summary" }],
  },

  // ---- Routine: annual influenza vaccines x7 ----
  { id: "mc-e19", patientId: "mc", date: yearsAgo(7), category: "immunization", title: "Influenza vaccine", summary: "Seasonal influenza vaccination.", bodyRegion: "arms", provider: PCP },
  { id: "mc-e20", patientId: "mc", date: yearsAgo(6), category: "immunization", title: "Influenza vaccine", summary: "Seasonal influenza vaccination.", bodyRegion: "arms", provider: PCP },
  { id: "mc-e21", patientId: "mc", date: yearsAgo(5), category: "immunization", title: "Influenza vaccine", summary: "Seasonal influenza vaccination.", bodyRegion: "arms", provider: PCP },
  { id: "mc-e22", patientId: "mc", date: yearsAgo(4), category: "immunization", title: "Influenza vaccine", summary: "Seasonal influenza vaccination.", bodyRegion: "arms", provider: PCP },
  { id: "mc-e23", patientId: "mc", date: yearsAgo(3), category: "immunization", title: "Influenza vaccine", summary: "Seasonal influenza vaccination.", bodyRegion: "arms", provider: PCP },
  { id: "mc-e24", patientId: "mc", date: yearsAgo(2), category: "immunization", title: "Influenza vaccine", summary: "Seasonal influenza vaccination.", bodyRegion: "arms", provider: PCP },
  { id: "mc-e25", patientId: "mc", date: yearsAgo(1), category: "immunization", title: "Influenza vaccine", summary: "Seasonal influenza vaccination.", bodyRegion: "arms", provider: PCP },

  // ---- Routine: annual physicals x7 (most recent, monthsAgo(2), = patient.lastSeen) ----
  { id: "mc-e26", patientId: "mc", date: monthsAgo(74), category: "visit", title: "Annual physical", summary: "Routine wellness check-up; chronic conditions reviewed and stable.", provider: PCP },
  { id: "mc-e27", patientId: "mc", date: monthsAgo(62), category: "visit", title: "Annual physical", summary: "Routine wellness check-up; chronic conditions reviewed and stable.", provider: PCP },
  { id: "mc-e28", patientId: "mc", date: monthsAgo(50), category: "visit", title: "Annual physical", summary: "Routine wellness check-up; chronic conditions reviewed and stable.", provider: PCP },
  { id: "mc-e29", patientId: "mc", date: monthsAgo(38), category: "visit", title: "Annual physical", summary: "Routine wellness check-up; chronic conditions reviewed and stable.", provider: PCP },
  { id: "mc-e30", patientId: "mc", date: monthsAgo(26), category: "visit", title: "Annual physical", summary: "Routine wellness check-up; chronic conditions reviewed and stable.", provider: PCP },
  { id: "mc-e31", patientId: "mc", date: monthsAgo(14), category: "visit", title: "Annual physical", summary: "Routine wellness check-up; chronic conditions reviewed and stable.", provider: PCP },
  { id: "mc-e32", patientId: "mc", date: monthsAgo(2), category: "visit", title: "Annual physical", summary: "Routine wellness check-up; A1c and blood pressure at goal.", provider: PCP },

  // ---- Screenings: recurring care gaps with cadence + due/overdue state ----
  {
    id: "mc-e33",
    patientId: "mc",
    date: daysAhead(3),
    category: "bloodwork",
    title: "HbA1c — quarterly monitoring",
    summary: "Next quarterly A1c is due.",
    bodyRegion: "blood_systemic",
    provider: PCP,
    status: "due",
    intervalMonths: 3,
    dueDate: daysAhead(3),
  },
  {
    id: "mc-e34",
    patientId: "mc",
    date: monthsAgo(2),
    category: "imaging",
    title: "Diabetic retinal screening",
    summary: "Annual dilated eye exam is overdue.",
    bodyRegion: "eyes",
    provider: EYE,
    location: "Bay Vision Center",
    status: "overdue",
    intervalMonths: 12,
    dueDate: monthsAgo(2),
  },
  {
    id: "mc-e35",
    patientId: "mc",
    date: daysAhead(21),
    category: "visit",
    title: "Diabetic foot exam",
    summary: "Annual monofilament foot exam due soon.",
    bodyRegion: "feet",
    provider: PCP,
    status: "due",
    intervalMonths: 12,
    dueDate: daysAhead(21),
  },
  {
    id: "mc-e36",
    patientId: "mc",
    date: daysAhead(30),
    category: "bloodwork",
    title: "Lipid panel",
    summary: "Annual lipid panel due.",
    bodyRegion: "blood_systemic",
    provider: PCP,
    status: "due",
    intervalMonths: 12,
    dueDate: daysAhead(30),
  },

  // ---- Scheduled future appointment ----
  {
    id: "mc-e37",
    patientId: "mc",
    date: monthsAhead(1),
    category: "visit",
    title: "Diabetes follow-up",
    summary: "Scheduled review of A1c, blood pressure and medication refills.",
    provider: PCP,
    location: "Whitfield Family Medicine",
    status: "scheduled",
  },
];

// Quarterly vitals over ~3 years: BP easing from 148/94 toward 132/84 on therapy,
// weight 78 -> 74 kg and BMI ~29 -> ~27 with lifestyle change.
const vitals: VitalReading[] = [
  { date: monthsAgo(30), systolic: 148, diastolic: 94, weight: 78, bmi: 29.0 },
  { date: monthsAgo(27), systolic: 146, diastolic: 93, weight: 78, bmi: 29.0 },
  { date: monthsAgo(24), systolic: 145, diastolic: 91, weight: 77, bmi: 28.6 },
  { date: monthsAgo(21), systolic: 143, diastolic: 90, weight: 77, bmi: 28.6 },
  { date: monthsAgo(18), systolic: 141, diastolic: 89, weight: 76, bmi: 28.3 },
  { date: monthsAgo(15), systolic: 139, diastolic: 88, weight: 76, bmi: 28.3 },
  { date: monthsAgo(12), systolic: 137, diastolic: 86, weight: 75, bmi: 27.9 },
  { date: monthsAgo(9), systolic: 135, diastolic: 85, weight: 75, bmi: 27.9 },
  { date: monthsAgo(6), systolic: 134, diastolic: 84, weight: 74, bmi: 27.5 },
  { date: monthsAgo(3), systolic: 132, diastolic: 84, weight: 74, bmi: 27.4 },
];

// One short inpatient observation stay (2 days) a few years ago.
const encounters: Encounter[] = [
  {
    id: "mc-enc1",
    patientId: "mc",
    label: "Observation — hyperglycemia",
    start: daysAgo(1400),
    end: daysAgo(1398),
    kind: "inpatient",
  },
];

const notes: ClinicalNote[] = [
  {
    id: "mc-n1",
    patientId: "mc",
    date: yearsAgo(20),
    author: PCP,
    body: "New diagnosis of type 2 diabetes confirmed on repeat testing. Started metformin 500 mg and referred to diabetes education; reviewed diet, weight management and home glucose monitoring.",
    pinnedToEventId: "mc-e3",
  },
  {
    id: "mc-n2",
    patientId: "mc",
    date: yearsAgo(11),
    author: EYE,
    body: "Mild non-proliferative diabetic retinopathy in both eyes on dilated exam. Annual screening advised; tight glycemic and blood-pressure control remains the priority.",
    pinnedToEventId: "mc-e5",
  },
  {
    id: "mc-n3",
    patientId: "mc",
    date: monthsAgo(2),
    author: PCP,
    body: "Diabetes and blood pressure well controlled — latest A1c 6.9% with readings trending toward goal. Patient is overdue for her annual retinal screening; ophthalmology referral placed. Lisinopril refill has lapsed and needs renewal.",
  },
];

export const margaretChen: PatientFixture = { patient, events, encounters, notes, vitals };
