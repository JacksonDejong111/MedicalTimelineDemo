import type {
  ClinicalNote,
  Encounter,
  MedicalEvent,
  Patient,
  PatientFixture,
  VitalReading,
} from "../data/types";
import { margaretChen } from "./patients/margaret-chen";
import { newPatient } from "./patients/new-patient";
import { complexPatient } from "./patients/complex-patient";

/**
 * The active roster is three fixtures chosen to stress the UI in different directions:
 * a typical ~20yr record, a brand-new sparse patient, and an extreme multi-morbidity chart.
 * Every layout decision has to hold on all three (the old 10-patient seed.ts is superseded).
 */
export const FIXTURES: PatientFixture[] = [margaretChen, newPatient, complexPatient];

const byId = new Map(FIXTURES.map((f) => [f.patient.id, f]));

export const patients: Patient[] = FIXTURES.map((f) => f.patient);
export const fixtureFor = (id: string): PatientFixture | undefined => byId.get(id);

export const eventsForPatient = (id: string): MedicalEvent[] =>
  (byId.get(id)?.events ?? []).slice().sort((a, b) => a.date.localeCompare(b.date));
export const encountersForPatient = (id: string): Encounter[] => byId.get(id)?.encounters ?? [];
export const notesForPatient = (id: string): ClinicalNote[] => byId.get(id)?.notes ?? [];
export const vitalsForPatient = (id: string): VitalReading[] => byId.get(id)?.vitals ?? [];
