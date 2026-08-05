import type { MedicalEvent, Patient } from "./types";

/**
 * In-memory placeholder data: 10 loosely-coherent patients, each with a history
 * spanning years across the 9 categories and many body regions — enough to exercise
 * swimlanes, filtering, auto-zoom, fade/dim and the body map. FAKE data; not clinically
 * accurate, only internally consistent (a diagnosis is followed by matching meds, labs
 * and follow-ups) so filtering demonstrates real value.
 *
 * Events are authored without ids; build() assigns stable ids (`<patientId>-e<n>`).
 */

type EventInput = Omit<MedicalEvent, "id" | "patientId">;
interface Seed {
  patient: Patient;
  events: EventInput[];
}

const range = (a: number, b: number): number[] =>
  Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** Annual autumn flu shots from `from`..`to`. */
const fluShots = (from: number, to: number, provider: string): EventInput[] =>
  range(from, to).map((y) => ({
    date: `${y}-10-12`,
    category: "immunization",
    title: "Influenza vaccine",
    summary: `Seasonal flu vaccination (${y}/${y + 1} season)`,
    bodyRegion: "arms",
    provider,
  }));

/** Routine check-up visits, one per listed year. */
const physicals = (years: number[], provider: string): EventInput[] =>
  years.map((y) => ({
    date: `${y}-04-08`,
    category: "visit",
    title: "Annual physical",
    summary: "Routine wellness check-up; vitals within expected range.",
    provider,
  }));

const SEEDS: Seed[] = [
  // 1 — Type 2 Diabetes + hypertension + diabetic eye disease
  {
    patient: {
      id: "p01",
      name: "Margaret Chen",
      dob: "1951-03-12",
      sex: "female",
      bloodType: "A+",
      allergies: ["Penicillin"],
      conditions: ["Type 2 Diabetes", "Hypertension", "Diabetic retinopathy"],
      primaryProvider: "Dr. Alan Whitfield",
    },
    events: [
      { date: "1951-03-12", category: "milestone", title: "Born", summary: "Born in San Francisco, CA.", bodyRegion: "blood_systemic" },
      { date: "2003-05-20", category: "diagnosis", title: "Hypertension", summary: "Stage 1 hypertension found at a routine visit.", bodyRegion: "chest_heart", provider: "Dr. Alan Whitfield", values: [{ label: "Blood pressure", value: "148/92 mmHg", refRange: "<130/80" }] },
      { date: "2003-05-22", endDate: "2016-09-14", category: "medication", title: "Lisinopril 10mg", summary: "ACE inhibitor for blood pressure; switched to a combination agent in 2016.", bodyRegion: "chest_heart", provider: "Dr. Alan Whitfield" },
      { date: "2006-09-14", category: "diagnosis", title: "Type 2 Diabetes", summary: "Diagnosed after elevated fasting glucose and HbA1c.", bodyRegion: "blood_systemic", provider: "Dr. Alan Whitfield", values: [{ label: "HbA1c", value: "7.8 %", refRange: "<5.7" }] },
      { date: "2006-09-16", category: "medication", title: "Metformin 500mg", summary: "First-line therapy for type 2 diabetes.", bodyRegion: "blood_systemic", provider: "Dr. Alan Whitfield" },
      { date: "2009-02-11", category: "diagnosis", title: "Hyperlipidemia", summary: "High LDL cholesterol on routine panel.", bodyRegion: "blood_systemic", values: [{ label: "LDL", value: "165 mg/dL", refRange: "<100" }] },
      { date: "2009-02-11", endDate: "2018-11-09", category: "medication", title: "Atorvastatin 20mg", summary: "Statin to lower cardiovascular risk; switched to rosuvastatin in 2018 for muscle aches.", bodyRegion: "chest_heart" },
      { date: "2012-06-18", category: "bloodwork", title: "HbA1c panel", summary: "Diabetes control improving on metformin.", bodyRegion: "blood_systemic", values: [{ label: "HbA1c", value: "6.9 %", refRange: "<7.0 (target)" }] },
      { date: "2015-03-03", category: "diagnosis", title: "Diabetic retinopathy", summary: "Mild non-proliferative changes in both eyes.", bodyRegion: "eyes", provider: "Dr. Susan Iyer", location: "Bay Vision Center" },
      { date: "2015-03-03", category: "imaging", title: "Dilated retinal exam", summary: "Fundus photography documenting microaneurysms.", bodyRegion: "eyes", provider: "Dr. Susan Iyer" },
      { date: "2018-11-09", category: "procedure", title: "Cataract surgery (right eye)", summary: "Phacoemulsification with lens implant; uncomplicated.", bodyRegion: "eyes", provider: "Dr. Susan Iyer", location: "Bay Vision Surgical" },
      { date: "2021-01-27", category: "bloodwork", title: "Renal panel", summary: "Kidney function monitored for diabetes; stable.", bodyRegion: "kidneys", values: [{ label: "eGFR", value: "72 mL/min", refRange: ">60" }] },
      { date: "2023-08-15", endDate: "2023-08-15", category: "treatment", title: "Diabetes education", summary: "Nutrition and glucose-monitoring coaching session.", bodyRegion: "blood_systemic" },
      ...physicals([2016, 2019, 2022, 2024], "Dr. Alan Whitfield"),
      ...fluShots(2019, 2025, "Dr. Alan Whitfield"),
    ],
  },

  // 2 — Coronary artery disease + heart attack
  {
    patient: {
      id: "p02",
      name: "James O'Sullivan",
      dob: "1968-07-22",
      sex: "male",
      bloodType: "O+",
      allergies: [],
      conditions: ["Coronary artery disease", "Prior myocardial infarction", "Hypertension"],
      primaryProvider: "Dr. Nadia Farouk",
    },
    events: [
      { date: "1968-07-22", category: "milestone", title: "Born", summary: "Born in Boston, MA.", bodyRegion: "blood_systemic" },
      { date: "2010-04-30", category: "diagnosis", title: "Hyperlipidemia", summary: "Elevated cholesterol at a workplace screening.", bodyRegion: "blood_systemic", values: [{ label: "Total cholesterol", value: "244 mg/dL", refRange: "<200" }] },
      { date: "2013-01-18", category: "diagnosis", title: "Hypertension", summary: "Persistently high readings over three visits.", bodyRegion: "chest_heart", values: [{ label: "Blood pressure", value: "152/96 mmHg", refRange: "<130/80" }] },
      { date: "2013-01-18", endDate: "2019-11-05", category: "medication", title: "Amlodipine 5mg", summary: "Calcium-channel blocker for hypertension; regimen changed after the 2019 heart attack.", bodyRegion: "chest_heart" },
      { date: "2019-11-02", category: "visit", title: "ER — chest pain", summary: "Presented with crushing substernal chest pain.", bodyRegion: "chest_heart", location: "Mercy General ER" },
      { date: "2019-11-02", endDate: "2019-11-02", category: "diagnosis", title: "Myocardial infarction", summary: "Acute STEMI of the anterior wall.", bodyRegion: "chest_heart", provider: "Dr. Nadia Farouk", location: "Mercy General" },
      { date: "2019-11-02", category: "procedure", title: "Coronary angioplasty + stent", summary: "Drug-eluting stent placed in the LAD artery.", bodyRegion: "chest_heart", provider: "Dr. Nadia Farouk", location: "Mercy General Cath Lab" },
      { date: "2019-11-05", category: "medication", title: "Aspirin 81mg + Clopidogrel", summary: "Dual antiplatelet therapy after stenting.", bodyRegion: "chest_heart" },
      { date: "2019-11-05", category: "medication", title: "Metoprolol 50mg", summary: "Beta-blocker to reduce cardiac workload.", bodyRegion: "chest_heart" },
      { date: "2019-12-01", endDate: "2020-02-23", category: "treatment", title: "Cardiac rehabilitation", summary: "12-week supervised exercise and lifestyle program.", bodyRegion: "chest_heart", location: "Mercy Cardiac Rehab" },
      { date: "2021-05-14", category: "imaging", title: "Exercise stress echo", summary: "No inducible ischemia; good stent patency.", bodyRegion: "chest_heart", provider: "Dr. Nadia Farouk" },
      { date: "2022-03-09", category: "bloodwork", title: "Lipid panel", summary: "LDL at target on high-intensity statin.", bodyRegion: "blood_systemic", values: [{ label: "LDL", value: "68 mg/dL", refRange: "<70 (high risk)" }] },
      { date: "2024-06-21", category: "imaging", title: "Coronary CT angiogram", summary: "Surveillance imaging; stent widely patent.", bodyRegion: "chest_heart", provider: "Dr. Nadia Farouk" },
      ...physicals([2020, 2021, 2023, 2025], "Dr. Nadia Farouk"),
      ...fluShots(2020, 2025, "Dr. Nadia Farouk"),
    ],
  },

  // 3 — Breast cancer, in remission
  {
    patient: {
      id: "p03",
      name: "Aisha Okonkwo",
      dob: "1985-11-03",
      sex: "female",
      bloodType: "B+",
      allergies: ["Latex"],
      conditions: ["Breast cancer (in remission)"],
      primaryProvider: "Dr. Rebecca Stern",
    },
    events: [
      { date: "1985-11-03", category: "milestone", title: "Born", summary: "Born in Houston, TX.", bodyRegion: "blood_systemic" },
      { date: "2014-05-19", category: "milestone", title: "Childbirth", summary: "Delivered first child; uncomplicated pregnancy.", bodyRegion: "abdomen_stomach" },
      { date: "2021-02-08", category: "imaging", title: "Screening mammogram", summary: "Suspicious cluster of microcalcifications, left breast.", bodyRegion: "chest_heart", provider: "Dr. Rebecca Stern", location: "Women's Imaging Center" },
      { date: "2021-02-22", category: "procedure", title: "Core needle biopsy", summary: "Image-guided biopsy of the left breast lesion.", bodyRegion: "chest_heart", provider: "Dr. Rebecca Stern" },
      { date: "2021-03-01", endDate: "2023-05-18", category: "diagnosis", title: "Breast cancer (Stage IIA)", summary: "Invasive ductal carcinoma, hormone-receptor positive.", bodyRegion: "chest_heart", provider: "Dr. Rebecca Stern", values: [{ label: "ER/PR", value: "Positive" }, { label: "HER2", value: "Negative" }] },
      { date: "2021-03-30", category: "procedure", title: "Lumpectomy", summary: "Breast-conserving surgery with sentinel node biopsy.", bodyRegion: "chest_heart", provider: "Dr. Marcus Hale", location: "University Oncology" },
      { date: "2021-05-10", endDate: "2021-08-30", category: "treatment", title: "Chemotherapy", summary: "Four cycles of adjuvant chemotherapy.", bodyRegion: "blood_systemic", location: "University Oncology Infusion" },
      { date: "2021-09-14", endDate: "2021-10-12", category: "treatment", title: "Radiation therapy", summary: "Whole-breast radiotherapy, 20 fractions.", bodyRegion: "chest_heart", location: "University Oncology" },
      { date: "2021-11-01", category: "medication", title: "Tamoxifen 20mg", summary: "Endocrine therapy to reduce recurrence risk.", bodyRegion: "chest_heart" },
      { date: "2022-04-12", category: "bloodwork", title: "Complete blood count", summary: "Counts recovered after chemotherapy.", bodyRegion: "blood_systemic", values: [{ label: "WBC", value: "5.6 ×10⁹/L", refRange: "4.0–11.0" }] },
      { date: "2022-05-06", category: "imaging", title: "Surveillance mammogram", summary: "No evidence of recurrent disease.", bodyRegion: "chest_heart", provider: "Dr. Rebecca Stern" },
      { date: "2023-05-18", category: "milestone", title: "Remission confirmed", summary: "Two years disease-free; ongoing surveillance.", bodyRegion: "chest_heart", provider: "Dr. Rebecca Stern" },
      { date: "2024-05-20", category: "imaging", title: "Surveillance mammogram", summary: "Stable; no suspicious findings.", bodyRegion: "chest_heart", provider: "Dr. Rebecca Stern" },
      ...physicals([2022, 2023, 2024, 2025], "Dr. Rebecca Stern"),
    ],
  },

  // 4 — COPD, ex-smoker
  {
    patient: {
      id: "p04",
      name: "Robert Feldman",
      dob: "1948-01-30",
      sex: "male",
      bloodType: "A-",
      allergies: ["Sulfa drugs"],
      conditions: ["COPD", "Former smoker"],
      primaryProvider: "Dr. Helen Park",
    },
    events: [
      { date: "1948-01-30", category: "milestone", title: "Born", summary: "Born in Cleveland, OH.", bodyRegion: "blood_systemic" },
      { date: "2011-10-05", endDate: "2013-04-02", category: "diagnosis", title: "Chronic bronchitis", summary: "Recurrent productive cough over two winters; later reclassified as COPD.", bodyRegion: "lungs", provider: "Dr. Helen Park" },
      { date: "2013-03-22", category: "imaging", title: "Chest X-ray", summary: "Hyperinflation consistent with COPD.", bodyRegion: "lungs", provider: "Dr. Helen Park" },
      { date: "2013-04-02", category: "diagnosis", title: "COPD", summary: "Spirometry confirmed moderate airflow obstruction.", bodyRegion: "lungs", provider: "Dr. Helen Park", values: [{ label: "FEV1", value: "58 %", refRange: ">80 % predicted" }] },
      { date: "2013-04-05", category: "medication", title: "Tiotropium inhaler", summary: "Long-acting bronchodilator, once daily.", bodyRegion: "lungs" },
      { date: "2013-04-05", endDate: "2013-07-05", category: "treatment", title: "Smoking cessation program", summary: "Counseling and nicotine replacement; quit within 3 months.", bodyRegion: "lungs" },
      { date: "2016-02-14", endDate: "2016-03-06", category: "diagnosis", title: "Pneumonia", summary: "Community-acquired pneumonia, right lower lobe.", bodyRegion: "lungs", location: "St. Luke's" },
      { date: "2016-02-14", endDate: "2016-02-21", category: "medication", title: "Azithromycin", summary: "Antibiotic course for pneumonia.", bodyRegion: "lungs" },
      { date: "2019-01-08", category: "visit", title: "ER — COPD exacerbation", summary: "Acute breathlessness; treated with steroids and nebulizers.", bodyRegion: "lungs", location: "St. Luke's ER" },
      { date: "2019-01-20", endDate: "2019-03-17", category: "treatment", title: "Pulmonary rehabilitation", summary: "Supervised breathing and conditioning program.", bodyRegion: "lungs" },
      { date: "2021-05-11", category: "imaging", title: "Chest CT", summary: "Emphysematous changes; no nodules.", bodyRegion: "lungs", provider: "Dr. Helen Park" },
      { date: "2022-09-30", category: "immunization", title: "Pneumococcal vaccine", summary: "PPSV23 to reduce pneumonia risk.", bodyRegion: "arms" },
      { date: "2023-07-19", category: "bloodwork", title: "Arterial blood gas", summary: "Mild chronic CO₂ retention, compensated.", bodyRegion: "lungs", values: [{ label: "pCO₂", value: "48 mmHg", refRange: "35–45" }] },
      ...physicals([2015, 2018, 2020, 2024], "Dr. Helen Park"),
      ...fluShots(2015, 2025, "Dr. Helen Park"),
    ],
  },

  // 5 — Hypothyroidism + migraine
  {
    patient: {
      id: "p05",
      name: "Priya Nair",
      dob: "1979-06-18",
      sex: "female",
      bloodType: "O-",
      allergies: ["Codeine"],
      conditions: ["Hypothyroidism", "Migraine"],
      primaryProvider: "Dr. Thomas Reed",
    },
    events: [
      { date: "1979-06-18", category: "milestone", title: "Born", summary: "Born in Edison, NJ.", bodyRegion: "blood_systemic" },
      { date: "2008-09-12", category: "diagnosis", title: "Migraine with aura", summary: "Recurrent throbbing headaches with visual aura.", bodyRegion: "brain", provider: "Dr. Thomas Reed" },
      { date: "2008-09-12", endDate: "2021-10-14", category: "medication", title: "Sumatriptan 50mg", summary: "Abortive therapy at migraine onset; use tapered after starting a preventive.", bodyRegion: "brain" },
      { date: "2011-03-27", category: "milestone", title: "Childbirth", summary: "Delivered first child.", bodyRegion: "abdomen_stomach" },
      { date: "2014-11-20", category: "diagnosis", title: "Hypothyroidism", summary: "Fatigue and weight gain; elevated TSH.", bodyRegion: "neck", provider: "Dr. Thomas Reed", values: [{ label: "TSH", value: "8.9 mIU/L", refRange: "0.4–4.0" }] },
      { date: "2014-11-22", category: "medication", title: "Levothyroxine 75mcg", summary: "Thyroid hormone replacement, once daily.", bodyRegion: "neck" },
      { date: "2015-05-15", category: "bloodwork", title: "Thyroid panel", summary: "TSH normalized on levothyroxine.", bodyRegion: "neck", values: [{ label: "TSH", value: "2.1 mIU/L", refRange: "0.4–4.0" }] },
      { date: "2016-12-03", endDate: "2016-12-17", category: "diagnosis", title: "Strep throat", summary: "Bacterial pharyngitis; treated with a short antibiotic course.", bodyRegion: "mouth_throat", provider: "Dr. Thomas Reed" },
      { date: "2018-02-03", endDate: "2018-02-03", category: "treatment", title: "Migraine preventive plan", summary: "Trigger diary and lifestyle changes; frequency reduced.", bodyRegion: "brain" },
      { date: "2019-07-08", category: "imaging", title: "Brain MRI", summary: "Ordered for aura change; unremarkable.", bodyRegion: "brain", provider: "Dr. Thomas Reed" },
      { date: "2021-10-14", category: "medication", title: "Propranolol 40mg", summary: "Added as a migraine preventive.", bodyRegion: "brain" },
      { date: "2023-01-19", category: "bloodwork", title: "Thyroid panel", summary: "Dose stable; levels within range.", bodyRegion: "neck", values: [{ label: "TSH", value: "1.8 mIU/L", refRange: "0.4–4.0" }] },
      ...physicals([2016, 2019, 2022, 2024], "Dr. Thomas Reed"),
      ...fluShots(2020, 2024, "Dr. Thomas Reed"),
    ],
  },

  // 6 — Chronic kidney disease + gout
  {
    patient: {
      id: "p06",
      name: "Diego Ramirez",
      dob: "1957-09-09",
      sex: "male",
      bloodType: "AB+",
      allergies: [],
      conditions: ["Chronic kidney disease (Stage 3)", "Gout", "Hypertension"],
      primaryProvider: "Dr. Karen Blythe",
    },
    events: [
      { date: "1957-09-09", category: "milestone", title: "Born", summary: "Born in Tucson, AZ.", bodyRegion: "blood_systemic" },
      { date: "2005-06-14", category: "diagnosis", title: "Hypertension", summary: "Elevated blood pressure at routine care.", bodyRegion: "chest_heart", values: [{ label: "Blood pressure", value: "150/94 mmHg", refRange: "<130/80" }] },
      { date: "2005-06-14", category: "medication", title: "Losartan 50mg", summary: "ARB chosen for kidney protection.", bodyRegion: "kidneys" },
      { date: "2010-08-21", category: "diagnosis", title: "Gout", summary: "Acute painful swelling of the right big toe.", bodyRegion: "feet", provider: "Dr. Karen Blythe", values: [{ label: "Uric acid", value: "9.2 mg/dL", refRange: "<6.8" }] },
      { date: "2010-08-23", category: "medication", title: "Allopurinol 300mg", summary: "Urate-lowering therapy to prevent flares.", bodyRegion: "feet" },
      { date: "2016-04-02", category: "diagnosis", title: "Chronic kidney disease", summary: "Reduced kidney function on repeat testing.", bodyRegion: "kidneys", provider: "Dr. Karen Blythe", values: [{ label: "eGFR", value: "52 mL/min", refRange: ">60" }] },
      { date: "2016-04-20", category: "visit", title: "Nephrology consult", summary: "CKD staging and management plan established.", bodyRegion: "kidneys", provider: "Dr. Omar Haddad", location: "Desert Nephrology" },
      { date: "2017-01-30", category: "imaging", title: "Renal ultrasound", summary: "Both kidneys slightly small; no obstruction.", bodyRegion: "kidneys", provider: "Dr. Omar Haddad" },
      { date: "2018-09-11", endDate: "2018-09-11", category: "treatment", title: "Renal diet counseling", summary: "Low-sodium, controlled-protein dietary plan.", bodyRegion: "kidneys" },
      { date: "2020-02-17", category: "bloodwork", title: "Renal panel", summary: "Kidney function stable on current therapy.", bodyRegion: "kidneys", values: [{ label: "eGFR", value: "48 mL/min", refRange: ">60" }, { label: "Creatinine", value: "1.6 mg/dL", refRange: "0.7–1.3" }] },
      { date: "2023-03-05", category: "bloodwork", title: "Renal panel", summary: "Slow decline; nephrology follow-up continued.", bodyRegion: "kidneys", values: [{ label: "eGFR", value: "44 mL/min", refRange: ">60" }] },
      ...physicals([2014, 2019, 2022, 2025], "Dr. Karen Blythe"),
      ...fluShots(2018, 2025, "Dr. Karen Blythe"),
    ],
  },

  // 7 — Asthma + anxiety (younger adult)
  {
    patient: {
      id: "p07",
      name: "Emily Novak",
      dob: "1996-04-25",
      sex: "female",
      bloodType: "A+",
      allergies: ["Peanuts", "Pollen"],
      conditions: ["Asthma", "Generalized anxiety"],
      primaryProvider: "Dr. Grace Lin",
    },
    events: [
      { date: "1996-04-25", category: "milestone", title: "Born", summary: "Born in Madison, WI.", bodyRegion: "blood_systemic" },
      ...fluShots(2004, 2010, "Dr. Grace Lin"),
      { date: "2005-08-16", category: "diagnosis", title: "Asthma", summary: "Exercise-induced wheeze diagnosed in childhood.", bodyRegion: "lungs", provider: "Dr. Grace Lin" },
      { date: "2005-08-16", category: "medication", title: "Albuterol inhaler", summary: "Rescue inhaler for acute symptoms.", bodyRegion: "lungs" },
      { date: "2012-05-09", category: "diagnosis", title: "Allergic rhinitis", summary: "Seasonal pollen allergy with skin testing.", bodyRegion: "skin", provider: "Dr. Grace Lin" },
      { date: "2016-03-22", category: "visit", title: "ER — asthma flare", summary: "Acute wheeze after respiratory infection; nebulized.", bodyRegion: "lungs", location: "Campus Health ER" },
      { date: "2017-10-30", category: "diagnosis", title: "Generalized anxiety", summary: "Persistent worry and restlessness affecting sleep.", bodyRegion: "brain", provider: "Dr. Grace Lin" },
      { date: "2017-11-02", endDate: "2020-09-15", category: "medication", title: "Sertraline 50mg", summary: "SSRI for anxiety; tapered off after CBT and symptom improvement.", bodyRegion: "brain" },
      { date: "2018-01-15", endDate: "2018-06-15", category: "treatment", title: "Cognitive behavioral therapy", summary: "Weekly CBT sessions; coping strategies.", bodyRegion: "brain", location: "Lakeside Counseling" },
      { date: "2019-06-12", category: "procedure", title: "Wrist fracture repair", summary: "Closed reduction and casting after a fall cycling.", bodyRegion: "arms", location: "Madison Ortho" },
      { date: "2019-06-12", endDate: "2019-07-10", category: "diagnosis", title: "Concussion", summary: "Mild concussion from the same cycling fall; resolved fully.", bodyRegion: "head", provider: "Dr. Grace Lin" },
      { date: "2021-09-08", category: "medication", title: "Fluticasone inhaler", summary: "Daily controller added for persistent asthma.", bodyRegion: "lungs" },
      { date: "2023-04-18", category: "bloodwork", title: "Allergy IgE panel", summary: "Confirmed sensitization to peanut and grass pollen.", bodyRegion: "blood_systemic", values: [{ label: "Total IgE", value: "312 IU/mL", refRange: "<114" }] },
      ...physicals([2015, 2020, 2023, 2025], "Dr. Grace Lin"),
    ],
  },

  // 8 — Osteoarthritis + hip replacement + atrial fibrillation (older adult)
  {
    patient: {
      id: "p08",
      name: "Walter Kowalski",
      dob: "1943-12-05",
      sex: "male",
      bloodType: "B-",
      allergies: ["Iodine contrast"],
      conditions: ["Osteoarthritis", "Atrial fibrillation"],
      primaryProvider: "Dr. Priscilla Yang",
    },
    events: [
      { date: "1943-12-05", category: "milestone", title: "Born", summary: "Born in Pittsburgh, PA.", bodyRegion: "blood_systemic" },
      { date: "2009-05-18", endDate: "2011-06-15", category: "diagnosis", title: "Osteoarthritis (hip)", summary: "Chronic right hip pain and stiffness; resolved by the hip replacement.", bodyRegion: "legs", provider: "Dr. Priscilla Yang" },
      { date: "2009-05-18", endDate: "2011-08-26", category: "medication", title: "Naproxen 500mg", summary: "NSAID for arthritis pain; stopped after the hip replacement.", bodyRegion: "legs" },
      { date: "2011-02-24", category: "imaging", title: "Hip X-ray", summary: "Severe joint-space narrowing of the right hip.", bodyRegion: "legs", provider: "Dr. Priscilla Yang" },
      { date: "2011-06-15", category: "procedure", title: "Total hip replacement", summary: "Right total hip arthroplasty; uncomplicated.", bodyRegion: "legs", provider: "Dr. Ian McGraw", location: "Steel City Ortho" },
      { date: "2011-07-01", endDate: "2011-08-26", category: "treatment", title: "Physical therapy", summary: "Post-operative rehab; regained full mobility.", bodyRegion: "legs" },
      { date: "2017-09-03", category: "diagnosis", title: "Atrial fibrillation", summary: "Irregular pulse found at a routine visit; ECG confirmed.", bodyRegion: "chest_heart", provider: "Dr. Priscilla Yang" },
      { date: "2017-09-05", category: "medication", title: "Apixaban 5mg", summary: "Anticoagulant to reduce stroke risk.", bodyRegion: "blood_systemic" },
      { date: "2017-09-05", category: "medication", title: "Diltiazem 120mg", summary: "Rate control for atrial fibrillation.", bodyRegion: "chest_heart" },
      { date: "2018-03-20", category: "imaging", title: "Echocardiogram", summary: "Preserved heart function; mild atrial enlargement.", bodyRegion: "chest_heart", provider: "Dr. Priscilla Yang" },
      { date: "2019-05-22", category: "diagnosis", title: "Age-related hearing loss", summary: "Reduced high-frequency hearing on both sides.", bodyRegion: "ears", provider: "Dr. Priscilla Yang" },
      { date: "2019-06-30", endDate: "2019-06-30", category: "treatment", title: "Hearing aids fitted", summary: "Bilateral hearing aids; marked improvement in conversation.", bodyRegion: "ears" },
      { date: "2020-11-12", category: "visit", title: "Fall — no fracture", summary: "Slipped on ice; X-rays clear, observation only.", bodyRegion: "back_spine", location: "Allegheny Urgent Care" },
      { date: "2022-06-08", category: "bloodwork", title: "Kidney + electrolytes", summary: "Routine monitoring on anticoagulant therapy.", bodyRegion: "blood_systemic", values: [{ label: "Potassium", value: "4.3 mmol/L", refRange: "3.5–5.1" }] },
      ...physicals([2013, 2016, 2019, 2023], "Dr. Priscilla Yang"),
      ...fluShots(2016, 2025, "Dr. Priscilla Yang"),
    ],
  },

  // 9 — Rheumatoid arthritis
  {
    patient: {
      id: "p09",
      name: "Fatima Al-Rashid",
      dob: "1972-02-14",
      sex: "female",
      bloodType: "O+",
      allergies: ["Aspirin"],
      conditions: ["Rheumatoid arthritis"],
      primaryProvider: "Dr. Leah Brandt",
    },
    events: [
      { date: "1972-02-14", category: "milestone", title: "Born", summary: "Born in Detroit, MI.", bodyRegion: "blood_systemic" },
      { date: "2013-07-11", category: "visit", title: "Joint pain evaluation", summary: "Morning stiffness and swelling in both hands.", bodyRegion: "hands", provider: "Dr. Leah Brandt" },
      { date: "2013-07-25", category: "bloodwork", title: "Rheumatology panel", summary: "Positive inflammatory markers and antibodies.", bodyRegion: "blood_systemic", values: [{ label: "Anti-CCP", value: "Positive" }, { label: "CRP", value: "18 mg/L", refRange: "<5" }] },
      { date: "2013-08-05", category: "diagnosis", title: "Rheumatoid arthritis", summary: "Seropositive RA affecting the hands and wrists.", bodyRegion: "hands", provider: "Dr. Leah Brandt", location: "Midtown Rheumatology" },
      { date: "2013-08-08", endDate: "2016-05-30", category: "medication", title: "Methotrexate 15mg", summary: "First-line DMARD, weekly dosing; switched to a biologic in 2016.", bodyRegion: "hands" },
      { date: "2014-02-19", category: "imaging", title: "Hand X-rays", summary: "Early erosive changes at the finger joints.", bodyRegion: "hands", provider: "Dr. Leah Brandt" },
      { date: "2016-05-30", category: "medication", title: "Adalimumab", summary: "Biologic added for inadequate response.", bodyRegion: "blood_systemic" },
      { date: "2016-06-10", endDate: "2016-09-10", category: "treatment", title: "Occupational therapy", summary: "Joint-protection techniques and hand exercises.", bodyRegion: "hands" },
      { date: "2018-11-14", category: "bloodwork", title: "Disease-activity labs", summary: "Inflammation controlled on combination therapy.", bodyRegion: "blood_systemic", values: [{ label: "CRP", value: "3 mg/L", refRange: "<5" }] },
      { date: "2021-04-27", category: "imaging", title: "Hand ultrasound", summary: "Low synovial activity; disease in remission.", bodyRegion: "hands", provider: "Dr. Leah Brandt" },
      { date: "2023-09-16", category: "bloodwork", title: "Methotrexate monitoring", summary: "Liver function normal; therapy continued.", bodyRegion: "liver", values: [{ label: "ALT", value: "26 U/L", refRange: "7–56" }] },
      ...physicals([2015, 2019, 2022, 2024], "Dr. Leah Brandt"),
      ...fluShots(2017, 2024, "Dr. Leah Brandt"),
    ],
  },

  // 10 — Crohn's disease (young adult)
  {
    patient: {
      id: "p10",
      name: "Thomas Berg",
      dob: "2001-08-30",
      sex: "male",
      bloodType: "A+",
      allergies: [],
      conditions: ["Crohn's disease"],
      primaryProvider: "Dr. Sofia Marchetti",
    },
    events: [
      { date: "2001-08-30", category: "milestone", title: "Born", summary: "Born in Portland, OR.", bodyRegion: "blood_systemic" },
      ...fluShots(2008, 2014, "Dr. Sofia Marchetti"),
      { date: "2019-10-12", category: "visit", title: "Abdominal pain evaluation", summary: "Months of cramping, diarrhea and weight loss.", bodyRegion: "abdomen_stomach", provider: "Dr. Sofia Marchetti" },
      { date: "2019-10-28", category: "bloodwork", title: "Inflammatory markers", summary: "Elevated CRP and low iron; anemia of inflammation.", bodyRegion: "blood_systemic", values: [{ label: "CRP", value: "27 mg/L", refRange: "<5" }, { label: "Hemoglobin", value: "11.2 g/dL", refRange: "13.5–17.5" }] },
      { date: "2019-11-15", category: "procedure", title: "Colonoscopy", summary: "Patchy inflammation of the terminal ileum; biopsies taken.", bodyRegion: "abdomen_stomach", provider: "Dr. Sofia Marchetti", location: "Riverside GI" },
      { date: "2019-11-25", category: "diagnosis", title: "Crohn's disease", summary: "Confirmed on biopsy; ileocolonic distribution.", bodyRegion: "abdomen_stomach", provider: "Dr. Sofia Marchetti" },
      { date: "2019-12-02", endDate: "2021-01-20", category: "medication", title: "Azathioprine", summary: "Immunomodulator; stepped up to a biologic (infliximab) in 2021.", bodyRegion: "abdomen_stomach" },
      { date: "2020-06-18", category: "imaging", title: "MR enterography", summary: "Baseline small-bowel mapping; mild active disease.", bodyRegion: "abdomen_stomach", provider: "Dr. Sofia Marchetti" },
      { date: "2021-01-20", category: "medication", title: "Infliximab", summary: "Biologic infusion started for ongoing symptoms.", bodyRegion: "blood_systemic", location: "Riverside Infusion" },
      { date: "2021-02-10", endDate: "2021-05-10", category: "treatment", title: "Dietitian support", summary: "Nutritional plan during a flare; weight recovered.", bodyRegion: "abdomen_stomach" },
      { date: "2022-08-09", category: "bloodwork", title: "Disease monitoring", summary: "CRP normalized; remission on biologic therapy.", bodyRegion: "blood_systemic", values: [{ label: "CRP", value: "2 mg/L", refRange: "<5" }] },
      { date: "2024-03-14", category: "procedure", title: "Surveillance colonoscopy", summary: "Mucosal healing; no active inflammation.", bodyRegion: "abdomen_stomach", provider: "Dr. Sofia Marchetti" },
      ...physicals([2021, 2023, 2025], "Dr. Sofia Marchetti"),
    ],
  },
];

/** Assign stable ids and flatten to the two in-memory collections the app reads. */
function build(seeds: Seed[]): { patients: Patient[]; events: MedicalEvent[] } {
  const patients = seeds.map((s) => s.patient);
  const events = seeds.flatMap((s) =>
    s.events.map((e, i) => ({ ...e, id: `${s.patient.id}-e${i + 1}`, patientId: s.patient.id })),
  );
  return { patients, events };
}

const built = build(SEEDS);

export const patients: Patient[] = built.patients;
export const events: MedicalEvent[] = built.events;

/** All events for one patient, sorted oldest -> newest. */
export function eventsForPatient(patientId: string): MedicalEvent[] {
  return events
    .filter((e) => e.patientId === patientId)
    .sort((a, b) => a.date.localeCompare(b.date));
}
