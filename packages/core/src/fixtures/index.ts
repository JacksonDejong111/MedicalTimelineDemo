import type {
  ClinicalNote,
  Encounter,
  MedicalEvent,
  Patient,
  PatientFixture,
  VitalReading,
} from "../data/types";
import { margaretChen } from "./patients/margaret-chen";
import { realPatients } from "../data/realFixtures";

/**
 * The active roster: the authored Margaret Chen fixture plus the real-data patients derived
 * at runtime from the git-ignored clinic CSV exports (see src/data/realFixtures.ts). The two
 * synthetic stress-test fixtures (new-patient, complex-patient) were retired when the real data
 * came in; their files remain as unimported reference. If the CSVs are absent (e.g. a fresh
 * clone without the PHI files) `realPatients` is empty and the roster is just Margaret Chen.
 */
export const FIXTURES: PatientFixture[] = [margaretChen, ...realPatients];

const byId = new Map(FIXTURES.map((f) => [f.patient.id, f]));

export const patients: Patient[] = FIXTURES.map((f) => f.patient);
export const fixtureFor = (id: string): PatientFixture | undefined => byId.get(id);

export const eventsForPatient = (id: string): MedicalEvent[] =>
  (byId.get(id)?.events ?? []).slice().sort((a, b) => a.date.localeCompare(b.date));
export const encountersForPatient = (id: string): Encounter[] => byId.get(id)?.encounters ?? [];
export const notesForPatient = (id: string): ClinicalNote[] => byId.get(id)?.notes ?? [];
export const vitalsForPatient = (id: string): VitalReading[] => byId.get(id)?.vitals ?? [];
