import type { EventCategory } from "./types";
import { categoryColor } from "../theme/tokens";

/**
 * Category display metadata: label + color + lane order. This is the config the
 * FilterBar chips and the Timeline swimlanes both read (top -> bottom = this order).
 * Colors come from the theme tokens — not duplicated here.
 */
export interface CategoryMeta {
  id: EventCategory;
  label: string;
  /** Compact label for tight spots (e.g. the timeline track gutter). */
  short: string;
  color: string;
}

/** Swimlane order, top to bottom (spec §3). */
export const CATEGORY_ORDER: EventCategory[] = [
  "diagnosis",
  "medication",
  "bloodwork",
  "treatment",
  "procedure",
  "imaging",
  "immunization",
  "visit",
  "milestone",
];

const LABELS: Record<EventCategory, string> = {
  diagnosis: "Diagnoses",
  medication: "Medications",
  bloodwork: "Bloodwork & Labs",
  treatment: "Treatments",
  procedure: "Procedures & Surgery",
  imaging: "Imaging",
  immunization: "Immunizations",
  visit: "Visits",
  milestone: "Milestones",
};

const SHORT: Record<EventCategory, string> = {
  diagnosis: "Diagnoses",
  medication: "Medications",
  bloodwork: "Bloodwork",
  treatment: "Treatments",
  procedure: "Procedures",
  imaging: "Imaging",
  immunization: "Vaccines",
  visit: "Visits",
  milestone: "Milestones",
};

export const CATEGORY_META: Record<EventCategory, CategoryMeta> = Object.fromEntries(
  CATEGORY_ORDER.map((id) => [
    id,
    { id, label: LABELS[id], short: SHORT[id], color: categoryColor[id] },
  ]),
) as Record<EventCategory, CategoryMeta>;

/** Ordered list for rendering lanes / chips. */
export const CATEGORIES: CategoryMeta[] = CATEGORY_ORDER.map((id) => CATEGORY_META[id]);

/**
 * Categories whose events have a DURATION (start → end, or ongoing) and render as bars
 * in the duration view. Every other category is a single point in time.
 */
export const DURATION_CATEGORIES: ReadonlySet<EventCategory> = new Set<EventCategory>([
  "diagnosis",
  "medication",
  "treatment",
]);
