import type { EventCategory, MedicalEvent } from "./types";

/**
 * Edit-permissions policy for a clinician using the timeline. The guiding rule (how real clinical
 * records work): the record is a legal, auditable document — append + amend-with-audit, never a
 * silent overwrite or a hard delete. This module encodes *what* a doctor may do to a given entry;
 * the DashboardContext keeps the in-memory audit log. In a real system all of this is enforced
 * SERVER-SIDE — the client only surfaces the affordances. TODO: back with a real API + auth.
 */

export interface Clinician {
  id: string;
  name: string;
  role: string;
}

/** The "logged-in" doctor. Mockup only — there is no real auth. */
export const CURRENT_CLINICIAN: Clinician = {
  id: "clin-reeves",
  name: "Dr. Sarah Reeves",
  role: "Attending physician",
};

export type EditAction = "annotate" | "amend" | "discontinue" | "resolve" | "flag-error";

export const ACTION_LABEL: Record<EditAction, string> = {
  annotate: "Annotation",
  amend: "Amendment",
  discontinue: "Discontinued",
  resolve: "Marked resolved",
  "flag-error": "Flagged: entered in error",
};

/** One immutable audit-log entry. Nothing is ever removed — corrections are new entries. */
export interface EditEntry {
  id: string;
  at: number; // ms epoch
  by: string; // clinician name
  byRole: string;
  eventId: string;
  eventTitle: string;
  action: EditAction;
  detail: string; // human-readable summary of the change
  reason?: string;
  /** Set on a medication dose amendment — the new dose (drives a new segment on the timeline bar). */
  newDose?: string;
}

export interface EditCaps {
  /** If set, the objective value came from this source system and is READ-ONLY to a clinician. */
  valueSource: string | null;
  /** Did the current clinician author this entry? If not, they may add an addendum, not edit it. */
  ownedByMe: boolean;
  canAnnotate: boolean; // append an annotation / addendum (always allowed)
  canAmend: boolean; // amend own clinical wording (never an objective value)
  canDiscontinue: boolean; // stop a medication order
  canResolve: boolean; // mark a problem resolved
  canFlagError: boolean; // never hard-delete — retract via "entered in error"
  /** One-line description of what a doctor may do to this entry. */
  note: string;
}

/** Objective results that a clinician must NOT edit — they come from the source system. */
const READONLY_SOURCE: Partial<Record<EventCategory, string>> = {
  bloodwork: "Laboratory",
  imaging: "Radiology",
};

export function editPolicy(e: MedicalEvent, me: Clinician = CURRENT_CLINICIAN): EditCaps {
  const valueSource = READONLY_SOURCE[e.category] ?? null;
  const ownedByMe = !!e.provider && e.provider === me.name;
  const isMed = e.category === "medication";
  const isDx = e.category === "diagnosis";
  return {
    valueSource,
    ownedByMe,
    canAnnotate: true,
    canAmend: isMed || (ownedByMe && !valueSource), // dose adjustment is an order change any doctor may make
    canDiscontinue: isMed,
    canResolve: isDx,
    canFlagError: true,
    note: valueSource
      ? `Objective result — value is read-only (source: ${valueSource}). You can annotate or flag it.`
      : isMed
        ? "Medication order — you can adjust the dose, discontinue it, or annotate it."
        : isDx
          ? "Problem / diagnosis — you can mark it resolved or annotate it."
          : ownedByMe
            ? "You authored this entry — you can amend or annotate it."
            : `Authored by ${e.provider ?? "another clinician"} — you can add an addendum, not edit the original.`,
  };
}
