/**
 * Sparse stress-case fixture — the "almost-empty" patient.
 *
 * Devin Park is newly established: ~2 months of history, three clinical events and NO
 * resulted labs. It exists to exercise how the timeline, lanes and body map cope with
 * near-empty data — a single vitals reading, one note, zero encounters — while the
 * FUTURE region is still populated (a scheduled BP recheck, a medication refill runway
 * and a baseline-labs-due marker) so forward-looking rendering is exercised even though
 * the past is bare. All FAKE, internally-consistent placeholder data.
 */
import type { PatientFixture, MedicalEvent, Encounter, ClinicalNote, VitalReading } from "../../data/types";
import { daysAgo, daysAhead, monthsAgo, monthsAhead } from "../dates";

const patient = {
  id: "np",
  name: "Devin Park",
  dob: "1993-06-14", // absolute (birth year); ~32 yrs
  sex: "male" as const,
  bloodType: "O+",
  allergies: [], // none on file
  conditions: ["Essential hypertension"],
  primaryProvider: "Dr. Rachel Osei",
  lastSeen: monthsAgo(2),
};

const events: MedicalEvent[] = [
  // 1 — the establishing visit; also carries the recurring BP-recheck cadence
  //     (intervalMonths + a scheduled dueDate) so the future region isn't empty.
  {
    id: "np-e1",
    patientId: "np",
    date: monthsAgo(2),
    category: "visit",
    title: "New patient office visit",
    summary: "Established care; elevated blood pressure noted and worked up.",
    provider: "Dr. Rachel Osei",
    location: "Riverside Family Medicine",
    status: "scheduled",
    dueDate: monthsAhead(1), // next BP recheck
    intervalMonths: 3,
  },
  // 2 — ongoing diagnosis (no endDate ⇒ active). BP is a clinical finding, not a lab.
  {
    id: "np-e2",
    patientId: "np",
    date: monthsAgo(2),
    category: "diagnosis",
    title: "Essential hypertension",
    summary: "Stage 1 hypertension confirmed on repeat readings.",
    bodyRegion: "chest_heart",
    provider: "Dr. Rachel Osei",
    values: [{ label: "Blood pressure", value: "150/96 mmHg", refRange: "<130/80" }],
  },
  // 3 — ongoing medication with a prescription runway (refillThrough).
  {
    id: "np-e3",
    patientId: "np",
    date: monthsAgo(2),
    category: "medication",
    title: "Amlodipine 5mg",
    summary: "Calcium-channel blocker started for hypertension; once daily.",
    bodyRegion: "chest_heart",
    provider: "Dr. Rachel Osei",
    refillThrough: monthsAhead(1),
  },
  // Forward-only marker (NOT one of the 3 historical events): baseline labs are ordered
  // but not yet drawn — a "due" item with no result, so it stays consistent with the
  // "no labs yet" story rather than adding a bloodwork RESULT to the history.
  {
    id: "np-e4",
    patientId: "np",
    date: daysAgo(2),
    category: "bloodwork",
    title: "Baseline metabolic panel (due)",
    summary: "Baseline labs ordered to work up new hypertension; not yet drawn.",
    bodyRegion: "blood_systemic",
    provider: "Dr. Rachel Osei",
    status: "due",
    dueDate: daysAhead(3), // ~now
  },
];

const encounters: Encounter[] = [];

const notes: ClinicalNote[] = [
  {
    id: "np-n1",
    patientId: "np",
    date: monthsAgo(2),
    author: "Dr. Rachel Osei",
    body: "New-patient intake: Stage 1 hypertension. Started amlodipine 5mg, baseline labs ordered, BP recheck arranged.",
    pinnedToEventId: "np-e1",
  },
];

const vitals: VitalReading[] = [
  { date: monthsAgo(2), systolic: 150, diastolic: 96, weight: 88, bmi: 28.4 },
];

export const newPatient: PatientFixture = { patient, events, encounters, notes, vitals };
