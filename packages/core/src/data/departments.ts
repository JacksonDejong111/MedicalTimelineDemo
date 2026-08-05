import type { BodyRegion, EventCategory, MedicalEvent } from "./types";

/**
 * Hospital departments / specialties. An event can belong to several (a diabetic HbA1c panel is
 * both Endocrinology and Laboratory). Selecting one in the FilterBar narrows the timeline to the
 * events relevant to that area of care. Mapping is heuristic — category + body region + keywords in
 * the title/summary — since the mockup data carries no explicit specialty tags.
 */
export type Department =
  | "primary-care"
  | "cardiology"
  | "endocrinology"
  | "nephrology"
  | "pulmonology"
  | "gastroenterology"
  | "neurology"
  | "ophthalmology"
  | "hematology"
  | "rheumatology"
  | "urology"
  | "orthopedics"
  | "dermatology"
  | "radiology"
  | "laboratory";

export const DEPARTMENTS: { id: Department; label: string }[] = [
  { id: "primary-care", label: "Primary Care" },
  { id: "cardiology", label: "Cardiology" },
  { id: "endocrinology", label: "Endocrinology" },
  { id: "nephrology", label: "Nephrology" },
  { id: "pulmonology", label: "Pulmonology" },
  { id: "gastroenterology", label: "Gastroenterology" },
  { id: "neurology", label: "Neurology" },
  { id: "ophthalmology", label: "Ophthalmology" },
  { id: "hematology", label: "Hematology" },
  { id: "rheumatology", label: "Rheumatology" },
  { id: "urology", label: "Urology" },
  { id: "orthopedics", label: "Orthopedics" },
  { id: "dermatology", label: "Dermatology" },
  { id: "radiology", label: "Radiology / Imaging" },
  { id: "laboratory", label: "Laboratory" },
];

export const DEPARTMENT_LABEL: Record<Department, string> = Object.fromEntries(
  DEPARTMENTS.map((d) => [d.id, d.label]),
) as Record<Department, string>;

interface Rule {
  kw?: RegExp;
  cats?: EventCategory[];
  regions?: BodyRegion[];
}

const RULES: Record<Department, Rule> = {
  "primary-care": {
    cats: ["visit", "immunization", "milestone"],
    kw: /physical|checkup|check-up|wellness|vaccin|influenza|\bflu\b|immuniz|preventive|counsel|annual|screening|health maintenance/i,
  },
  cardiology: {
    regions: ["chest_heart"],
    kw: /hypertens|blood pressure|\bbp\b|cholesterol|lipid|statin|cardio|cardiac|\bheart\b|atrial fibrillation|\bafib\b|heart failure|hfref|\blvef\b|coronary|angina|\becg\b|\bekg\b|echocardiogram|cardiovers|lisinopril|losartan|valsartan|amlodipine|metoprolol|carvedilol|diltiazem|atorvastatin|rosuvastatin|simvastatin|hydrochlorothiazide|furosemide|digoxin|aspirin|clopidogrel/i,
  },
  endocrinology: {
    kw: /diabet|hba1c|\ba1c\b|glucose|glyca?em|insulin|thyroid|endocrin|metformin|glipizide|glimepiride|sitagliptin|empagliflozin|levothyroxine|cholecalciferol|vitamin d/i,
  },
  nephrology: {
    regions: ["kidneys"],
    kw: /kidney|renal|egfr|creatinine|\bckd\b|nephro|dialysis|proteinuria|potassium surveillance/i,
  },
  pulmonology: {
    regions: ["lungs"],
    kw: /lung|\bcopd\b|asthma|pulmonary|spiromet|\bfev1\b|bronch|inhaler|emphysem|airflow|albuterol|tiotropium|spiriva|fluticasone|salmeterol|advair|budesonide|oxygen/i,
  },
  gastroenterology: {
    regions: ["abdomen_stomach", "liver"],
    kw: /colonoscopy|adenoma|gastro|\bgi\b|reflux|\bgerd\b|omeprazole|pantoprazole|endoscopy|stomach|bowel|\bcolon\b|hepat|liver|pancrea/i,
  },
  neurology: {
    regions: ["brain"],
    kw: /neuro|neuropath|seizure|epilep|stroke|\btia\b|migraine|cognitive|dementia|parkinson|alzheimer|gabapentin/i,
  },
  ophthalmology: {
    regions: ["eyes"],
    kw: /\beye|retina|retinal|retinopath|cataract|vision|glaucoma|ophthalm|dilated|macular|\boptic\b/i,
  },
  hematology: {
    kw: /an[ae]mia|hemoglob|h[ae]matolog|\bcbc\b|platelet|\binr\b|anticoag|warfarin|apixaban|rivaroxaban|\biron\b|ferritin|\besa\b|leukemia|lymphoma/i,
  },
  rheumatology: {
    kw: /gout|uric acid|podagra|urate|rheumat|\bra\b|lupus|allopurinol|colchicine|febuxostat|methotrexate|autoimmune/i,
  },
  urology: {
    kw: /prostat|\bbph\b|benign prostatic|tamsulosin|finasteride|urinary|bladder|\bpsa\b|urolog|kidney stone|incontinence/i,
  },
  orthopedics: {
    regions: ["back_spine", "legs", "arms", "hands", "feet", "neck"],
    kw: /osteoarthrit|\boa\b|arthr|arthroplasty|\bknee\b|\bhip\b|\btka\b|fracture|joint|orthop|spine|\bback\b|osteoporos|tendon|ligament/i,
  },
  dermatology: {
    regions: ["skin"],
    kw: /\bskin\b|dermat|rash|lesion|\bmole\b|eczema|psorias|melanoma/i,
  },
  radiology: {
    cats: ["imaging"],
    kw: /x-ray|xray|\bmri\b|\bct\b|ultrasound|mammogram|\bdexa\b|radiograph|imaging|\bscan\b|angiogram|fluoroscopy/i,
  },
  laboratory: {
    cats: ["bloodwork"],
    kw: /\bpanel\b|\blab\b|blood test|\bserum\b|monitoring/i,
  },
};

/** All departments an event touches. Always non-empty (unmatched events fall back to Primary Care). */
export function departmentsForEvent(e: MedicalEvent): Set<Department> {
  const text = `${e.title} ${e.summary}`;
  const out = new Set<Department>();
  for (const key of Object.keys(RULES) as Department[]) {
    const r = RULES[key];
    if (
      (r.cats && r.cats.includes(e.category)) ||
      (r.regions && e.bodyRegion && r.regions.includes(e.bodyRegion)) ||
      (r.kw && r.kw.test(text))
    ) {
      out.add(key);
    }
  }
  if (out.size === 0) out.add("primary-care");
  return out;
}
