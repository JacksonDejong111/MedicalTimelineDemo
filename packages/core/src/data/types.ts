/**
 * The placeholder-but-clean data model. Front-end only; all data lives in-memory (seed.ts).
 *
 * Extensibility note (spec): EventCategory is an open-ended union — a future dementIA
 * cognitive screening becomes just another category (`cognitive_screening`) with no
 * structural change, and `MedicalEvent.values` already carries structured results.
 */

export type BodyRegion =
  | "head"
  | "brain"
  | "eyes"
  | "ears"
  | "mouth_throat"
  | "neck"
  | "chest_heart"
  | "lungs"
  | "abdomen_stomach"
  | "liver"
  | "kidneys"
  | "back_spine"
  | "arms"
  | "hands"
  | "legs"
  | "feet"
  | "skin"
  | "blood_systemic";

export type EventCategory =
  | "diagnosis"
  | "medication"
  | "bloodwork"
  | "treatment"
  | "procedure"
  | "imaging"
  | "immunization"
  | "visit"
  | "milestone";
// extensible — a future 'cognitive_screening' slots in here.

export type Sex = "female" | "male";

/** A structured value (e.g. a lab result with a reference range). */
export interface EventValue {
  label: string;
  value: string;
  refRange?: string;
}

export interface MedicalEvent {
  id: string;
  patientId: string;
  date: string; // ISO (YYYY-MM-DD) — start (or the single point in time)
  /** For duration events (diagnoses / medications / treatments): when it ended. Omitted = ongoing. */
  endDate?: string;
  category: EventCategory;
  title: string; // short (source language — Spanish for the real clinic data)
  summary: string; // one line, digestible
  /** English translation of title/summary, shown in EN mode. Only set for the Spanish clinic-data
   *  fixtures (realFixtures.ts); authored English fixtures omit these and render `title`/`summary`. */
  titleEn?: string;
  summaryEn?: string;
  notesEn?: string;
  bodyRegion?: BodyRegion;
  provider?: string;
  location?: string;
  values?: EventValue[]; // e.g. labs
  notes?: string;

  // Forward-looking state (Feature 1). Absent ⇒ historical.
  status?: EventStatus;
  dueDate?: string; // ISO — next-due date for a screening / monitoring interval
  intervalMonths?: number; // recurrence cadence (e.g. A1c every 3 months)
  refillThrough?: string; // ISO — meds only: refill-exhaustion date (prescription runway)
  attachments?: Attachment[];
}

/** Where an entity sits relative to "today". */
export type EventStatus = "historical" | "scheduled" | "due" | "overdue";

/** A document hanging off a mark (mockup: opens a placeholder viewer with this label). */
export interface Attachment {
  id: string;
  label: string;
  type: "report" | "summary" | "image";
}

/** A hospital / ED / office encounter — rendered as a faint full-height band BEHIND the lanes. */
export interface Encounter {
  id: string;
  patientId: string;
  label: string;
  start: string; // ISO
  end: string; // ISO
  kind: "inpatient" | "ed" | "office";
}

/** A clinician annotation pinned to a date (and optionally to an event). Drives the Notes lane. */
export interface ClinicalNote {
  id: string;
  patientId: string;
  date: string; // ISO
  author: string;
  body: string;
  pinnedToEventId?: string;
}

/** A vitals reading. BP is a systolic/diastolic PAIR → rendered as a shaded band, not two lines. */
export interface VitalReading {
  date: string; // ISO
  systolic?: number; // mmHg
  diastolic?: number; // mmHg
  weight?: number; // kg
  bmi?: number;
}

export interface Patient {
  id: string;
  name: string;
  dob: string; // ISO
  sex: Sex;
  bloodType?: string;
  allergies: string[];
  conditions: string[];
  primaryProvider?: string;
  /** Last time the patient was seen (drives the work-queue "last seen" sort). ISO. */
  lastSeen?: string;
}

/** A fully-authored patient fixture: the patient plus all their timeline collections. */
export interface PatientFixture {
  patient: Patient;
  events: MedicalEvent[];
  encounters: Encounter[];
  notes: ClinicalNote[];
  vitals: VitalReading[];
}
