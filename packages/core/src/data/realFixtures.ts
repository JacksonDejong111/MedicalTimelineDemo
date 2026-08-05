import type {
  BodyRegion,
  EventCategory,
  MedicalEvent,
  PatientFixture,
  Sex,
} from "./types";
import { MONTHS_ES, translateServiceEn, translateDrugEn, translateNotesEn } from "./clinicalEs";

/**
 * Real-patient fixtures, derived AT RUNTIME from the clinic CSV exports.
 *
 * PRIVACY MODEL — this file contains NO patient data, only parsing + mapping logic.
 * The raw exports (src/data/*.csv) are git-ignored real PHI and never committed. Vite's
 * `import.meta.glob` inlines whatever CSVs are present on the local machine at build time;
 * on a machine without them the glob is empty and this module yields `[]`, so the app
 * gracefully falls back to just the authored Margaret Chen fixture.
 *
 * The exports are pseudonymous (numeric patientId only — no name, DOB, sex or diagnoses),
 * so patients are shown as "Patient <id>"; only DOB and sex are synthesized (deterministically,
 * from the id) and are explicitly flagged as not-from-source. Service / medication / specialty
 * text is kept in the original Spanish with a short English gloss in the summary.
 *
 * The three CSVs are relational (patientId + appointmentId):
 *   - appointmentsListExport : patientId, appointmentId, dateAppointment, valueTime, isOnline
 *   - receipesListExport     : patientId, appointmentId, productName, startDate, endDate, ...
 *   - servicesListExport     : patientId, appointmentId, serviceName, specialityName, creationDate, ...
 *
 * The rich patients have >1,800 service rows — far too many timeline points — so services are
 * aggregated: ongoing therapy specialties collapse to one duration "course" bar; clinical /
 * diagnostic specialties roll up to one point event per (month, category). Prescriptions become
 * medication bars with their real start/end dates.
 */

// The curated roster (5 rich + 4 lighter) that replaces the synthetic demo patients.
const TARGET_IDS = ["10246", "10226", "10434", "10224", "10258", "10269", "10253", "10280", "40546"];

// ---------------------------------------------------------------- CSV loading

/** Load every CSV sitting next to this file (empty object when none are present). */
const CSV_RAW = import.meta.glob("./*.csv", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const findCsv = (needle: string): string | undefined => {
  const key = Object.keys(CSV_RAW).find((k) => k.includes(needle));
  return key ? CSV_RAW[key] : undefined;
};

/** Minimal RFC-4180-ish CSV parser → array of row objects keyed by header. */
function parseCSV(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQ = false;
      } else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\r") {
      /* skip */
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  const header = (rows.shift() ?? []).map((h) => h.replace(/"/g, ""));
  return rows
    .filter((r) => r.length === header.length)
    .map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])));
}

// ------------------------------------------------------------ specialty model

type SpecMode = "point" | "course";
interface SpecMeta {
  en: string;
  cat: EventCategory;
  region?: BodyRegion;
  mode: SpecMode;
}

/** Spanish specialty → English gloss + default category + body region + aggregation mode. */
const SPEC: Record<string, SpecMeta> = {
  "Análisis Clínicos": { en: "Clinical laboratory", cat: "bloodwork", region: "blood_systemic", mode: "point" },
  "Medicina Interna": { en: "Internal medicine", cat: "visit", mode: "point" },
  "Enfermería": { en: "Nursing care", cat: "treatment", mode: "course" },
  "Cardiología": { en: "Cardiology", cat: "visit", region: "chest_heart", mode: "point" },
  "Otorrinolaringología": { en: "ENT / otolaryngology", cat: "visit", region: "ears", mode: "point" },
  Dental: { en: "Dental", cat: "procedure", region: "mouth_throat", mode: "point" },
  "Fisioterapia": { en: "Physiotherapy", cat: "treatment", region: "back_spine", mode: "course" },
  "Fisioterapia y Bienestar": { en: "Physiotherapy & wellness", cat: "treatment", region: "back_spine", mode: "course" },
  "Actividad Física": { en: "Physical activity / exercise", cat: "treatment", region: "legs", mode: "course" },
  "Podología": { en: "Podiatry / foot care", cat: "treatment", region: "feet", mode: "course" },
  "Alergología": { en: "Allergy", cat: "visit", region: "blood_systemic", mode: "point" },
  "Dermatología": { en: "Dermatology", cat: "visit", region: "skin", mode: "point" },
  "Psicología": { en: "Psychology", cat: "treatment", region: "brain", mode: "course" },
  "Urología": { en: "Urology", cat: "visit", region: "kidneys", mode: "point" },
  "Diagnostico por imagen": { en: "Diagnostic imaging", cat: "imaging", mode: "point" },
  "Angiología y Cirugía Vascular": { en: "Angiology & vascular surgery", cat: "visit", region: "chest_heart", mode: "point" },
  "Dietética y Nutrición": { en: "Dietetics & nutrition", cat: "treatment", region: "abdomen_stomach", mode: "course" },
  "Aparato Digestivo": { en: "Gastroenterology", cat: "visit", region: "abdomen_stomach", mode: "point" },
  Acupuntura: { en: "Acupuncture", cat: "treatment", mode: "course" },
  "Medicina Familiar y Comunitaria": { en: "Family medicine", cat: "visit", mode: "point" },
  "Ginecología y Obstetricia": { en: "Gynecology & obstetrics", cat: "visit", region: "abdomen_stomach", mode: "point" },
  "Oftalmología": { en: "Ophthalmology", cat: "visit", region: "eyes", mode: "point" },
  "Endocrinología y Nutrición": { en: "Endocrinology & nutrition", cat: "treatment", region: "neck", mode: "course" },
  "Cirugía Ortopédica y Traumatología": { en: "Orthopedic surgery", cat: "procedure", region: "legs", mode: "point" },
  "Neurología": { en: "Neurology", cat: "visit", region: "brain", mode: "point" },
  "Medicina Predictiva Personalizada": { en: "Personalized predictive medicine", cat: "bloodwork", region: "blood_systemic", mode: "point" },
  "Wellness Gimnasios": { en: "Wellness — gym", cat: "treatment", region: "legs", mode: "course" },
  "Wellness SPA y Balnearios": { en: "Wellness — spa", cat: "treatment", region: "skin", mode: "course" },
};

const skipSpec = (s: string | undefined): boolean =>
  !s || /^\(NO TOCAR\)|^TESTS$|TEST/i.test(s) || !(s in SPEC);

/**
 * Refine a service's category from keywords in its name, in priority order. Matched against the raw
 * (accented) Spanish name. `uña` uses ñ ONLY so it can't false-match "una" (= a/one, e.g. an X-ray
 * "UNA PROYECCIÓN"); radiology "proyección" is caught by the imaging rule first regardless.
 */
const REFINE: [RegExp, EventCategory][] = [
  // imaging — radiology, ultrasound / echo / doppler, MRI / CT, X-ray projections
  [/radiograf|ecograf|ecocardiograma|telerradiograf|ortopantomograf|resonancia|\bR\.?M\.?N|tomograf|dentascan|\bTAC\b|densitometr|doppler|mamograf|piramide nasal|proyeccion/i, "imaging"],
  // labs
  [/hemograma|\bperfil\b|hemoglobina|glucosa|colesterol|\borina\b|suero|serolog|cultivo|recuento|\bpanel\b|marcador|\bIGA\b|potasio|\bLCR\b|dihidroxi/i, "bloodwork"],
  // in-office therapies — respiratory nebulizers, allergy immunotherapy
  [/aerosolterap|aerosoles|ventiloterap|nebuliz|inmunoterapia/i, "treatment"],
  // procedures — surgery / interventions AND instrumented diagnostic studies (ECG, audiometry, endoscopy…)
  [/obturaci|extracci|endodoncia|cirug|biopsia|drenaje|infiltraci|quiropodia|uña|electrocoagul|crioterapia|implantaci|\bimplante\b|sutura|desbridamiento|reconstrucci|\bcorona\b|pr[oó]tesis|empaste|exodoncia|quir[uú]rgic|tratamiento quir|\bSRP\b|pulpar|punci[oó]n|pericardiocentesis|ligadura|embolectom|angioplast|amputaci|lavado.{0,4}vesical|desfibrilador|ablaci|ex[eé]resis|resecci|frenectom|alargamiento|alvelotom|electrocardiograf|holter|ergometr|espirometr|audiometr|timpanometr|impedanciometr|flujometr|endoscop|fibroscop|laringoscop|salpingoscop|microscopica|manometr|prick|patch test|intradermo|epicutane|provocaci[oó]n|fotopatch/i, "procedure"],
];
const isVisitWord = (n: string): boolean =>
  /consulta|revisi[oó]n|visita|videoconsulta|sesi[oó]n|clase|informativa|seguimiento/i.test(n);

function refineCat(name: string, specCat: EventCategory): EventCategory {
  for (const [re, cat] of REFINE) if (re.test(name)) return cat;
  if (isVisitWord(name)) return specCat === "treatment" ? "treatment" : "visit";
  return specCat;
}

// ----------------------------------------------------------- medication gloss

const DRUG: [RegExp, string][] = [
  [/ibuprofen/i, "Ibuprofen — NSAID analgesic"],
  [/nolotil|metamizol/i, "Metamizole — analgesic"],
  [/paracetamol|hemicraneal/i, "Analgesic / antipyretic"],
  [/augmentine|amoxicilina|clavul/i, "Amoxicillin/clavulanate — antibiotic"],
  [/azitromicin/i, "Azithromycin — antibiotic"],
  [/acetilcistein/i, "Acetylcysteine — mucolytic"],
  [/canagliflozin|dapagliflozin|empagliflozin/i, "SGLT2 inhibitor — diabetes"],
  [/tinzaparin|enoxaparin|heparin/i, "Low-molecular-weight heparin — anticoagulant"],
  [/acamprosat/i, "Acamprosate — alcohol dependence"],
  [/omeprazol|pantoprazol|esomeprazol/i, "Proton-pump inhibitor"],
  [/algeldrato|almagato|magnesio hidr/i, "Antacid"],
  [/serenity|absorbente|slip/i, "Incontinence pads"],
  [/mentha|aceite esencial/i, "Herbal / essential-oil preparation"],
  [/anticatarral|edigen/i, "Cold & flu remedy"],
];
const drugGloss = (n: string): string => DRUG.find(([re]) => re.test(n))?.[1] ?? "Prescription";

// -------------------------------------------------------------------- helpers

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ym = (iso: string): string => iso.slice(0, 7);
const prettyMonth = (yyyymm: string): string => {
  const [y, m] = yyyymm.split("-");
  return `${MONTHS[+m - 1]} ${y}`;
};
const prettyMonthEs = (yyyymm: string): string => {
  const [y, m] = yyyymm.split("-");
  return `${MONTHS_ES[+m - 1]} ${y}`;
};
const uniq = <T,>(a: T[]): T[] => [...new Set(a)];
const clip = (s: string, n: number): string => (s.length > n ? s.slice(0, n - 1) + "…" : s);

/** Deterministic synthetic DOB (1945–1996) — NOT from source; flagged in the Born milestone. */
function synthDob(id: string): string {
  const n = parseInt(id, 10) || 0;
  const year = 1945 + (n % 52);
  const month = 1 + (n % 12);
  const day = 1 + (n % 27);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
const synthSex = (id: string): Sex => ((parseInt(id, 10) || 0) % 2 === 0 ? "female" : "male");

// ------------------------------------------------------------- fixture builder

function buildPatient(
  pid: string,
  services: Record<string, string>[],
  recipes: Record<string, string>[],
): PatientFixture | null {
  const sv = services.filter((s) => s.patientId === pid && !skipSpec(s.specialityName));
  if (sv.length === 0) return null;
  const rc = recipes.filter((r) => r.patientId === pid);

  const allDates = sv.map((s) => (s.creationDate ?? "").slice(0, 10)).filter(Boolean).sort();
  const dob = synthDob(pid);
  const events: MedicalEvent[] = [];
  let n = 0;
  const eid = (): string => `${pid}-e${++n}`;

  events.push({
    id: eid(),
    patientId: `pt${pid}`,
    date: dob,
    category: "milestone",
    title: "Nacimiento",
    titleEn: "Born",
    summary: "Nacimiento · fecha sintética (no consta en la exportación de origen).",
    summaryEn: "Born · synthetic date (not present in the source export).",
    bodyRegion: "blood_systemic",
  });

  // Group services by specialty.
  const bySpec = new Map<string, Record<string, string>[]>();
  for (const s of sv) {
    const arr = bySpec.get(s.specialityName) ?? [];
    arr.push(s);
    bySpec.set(s.specialityName, arr);
  }

  for (const [spec, rows] of bySpec) {
    const meta = SPEC[spec];
    const rowDates = rows.map((r) => (r.creationDate ?? "").slice(0, 10)).filter(Boolean).sort();
    const first = rowDates[0];
    const last = rowDates[rowDates.length - 1];
    const names = uniq(rows.map((r) => r.serviceName).filter(Boolean));

    if (meta.mode === "course") {
      // One duration bar spanning the whole course.
      const n = rows.length;
      events.push({
        id: eid(),
        patientId: `pt${pid}`,
        date: first,
        endDate: last === first ? undefined : last,
        category: "treatment",
        title: spec,
        titleEn: meta.en,
        summary: `${spec} — ${n} sesión${n > 1 ? "es" : ""} (${prettyMonthEs(ym(first))}–${prettyMonthEs(ym(last))}).`,
        summaryEn: `${meta.en} — ${n} session${n > 1 ? "s" : ""} (${prettyMonth(ym(first))}–${prettyMonth(ym(last))}).`,
        bodyRegion: meta.region,
        notes: names.slice(0, 6).join("; "),
        notesEn: names.slice(0, 6).map((s) => translateServiceEn(s, meta.en)).join("; "),
      });
    } else {
      // Roll up to one point event per (month, refined category).
      const groups = new Map<string, { cat: EventCategory; dates: string[]; names: string[] }>();
      for (const r of rows) {
        const d = (r.creationDate ?? "").slice(0, 10);
        if (!d) continue;
        const cat = refineCat(r.serviceName ?? "", meta.cat);
        const key = `${ym(d)}|${cat}`;
        const g = groups.get(key) ?? { cat, dates: [], names: [] };
        g.dates.push(d);
        g.names.push(r.serviceName);
        groups.set(key, g);
      }
      for (const g of groups.values()) {
        g.dates.sort();
        const distinct = uniq(g.names.filter(Boolean));
        const label = distinct[0] ?? spec;
        const labelEn = translateServiceEn(label, meta.en);
        const nVisits = g.dates.length;
        const mo = ym(g.dates[0]);
        const listEs = distinct.slice(0, 3).join("; ");
        const listEn = distinct.slice(0, 3).map((s) => translateServiceEn(s, meta.en)).join("; ");
        events.push({
          id: eid(),
          patientId: `pt${pid}`,
          date: g.dates[0],
          category: g.cat,
          title: clip(label, 60),
          titleEn: clip(labelEn, 60),
          summary: `${spec}${nVisits > 1 ? ` — ${nVisits} visitas` : ""} (${prettyMonthEs(mo)}). ${listEs}`.trim(),
          summaryEn: `${meta.en}${nVisits > 1 ? ` — ${nVisits} visits` : ""} (${prettyMonth(mo)}). ${listEn}`.trim(),
          bodyRegion: meta.region,
        });
      }
    }
  }

  // Prescriptions → medication bars (dedupe by product, most-recent 20, real dates).
  const seenMed = new Set<string>();
  const meds = rc
    .filter((r) => r.productName && r.startDate)
    .sort((a, b) => (b.startDate ?? "").localeCompare(a.startDate ?? ""))
    .filter((r) => {
      const k = r.productName.toLowerCase().slice(0, 40);
      if (seenMed.has(k)) return false;
      seenMed.add(k);
      return true;
    })
    .slice(0, 20);
  for (const m of meds) {
    // Vaccines are dispensed through the prescriptions export too, but they're point-in-time
    // IMMUNIZATIONS, not duration medications — route them to the Immunizations lane instead of a
    // Medications bar. (e.g. the source lists "meningitis" as a prescribed product = the mening. vaccine.)
    const isVaccine = /vacuna|vaccine|meningitis|prevenar|gardasil|vaxneuvance|nimenrix|bexsero|trumenba|menveo|nimen|boostrix|influenza|antigripal|neumo/i.test(
      m.productName,
    );
    events.push(
      isVaccine
        ? {
            id: eid(),
            patientId: `pt${pid}`,
            date: m.startDate,
            category: "immunization",
            title: clip(m.productName, 52),
            titleEn: clip(translateDrugEn(m.productName), 52),
            summary: "Vacuna",
            summaryEn: "Vaccination",
            bodyRegion: "arms",
            notes: m.productName,
            notesEn: translateNotesEn(m.productName),
          }
        : {
            id: eid(),
            patientId: `pt${pid}`,
            date: m.startDate,
            endDate: m.endDate || undefined,
            category: "medication",
            title: clip(m.productName, 52),
            titleEn: clip(translateDrugEn(m.productName), 52),
            summary: drugGloss(m.productName),
            summaryEn: drugGloss(m.productName),
            bodyRegion: "blood_systemic",
            notes: m.productName,
            notesEn: translateNotesEn(m.productName),
          },
    );
  }

  return {
    patient: {
      id: `pt${pid}`,
      name: `Patient ${pid}`,
      dob,
      sex: synthSex(pid),
      allergies: [],
      conditions: [],
      lastSeen: allDates[allDates.length - 1],
    },
    events,
    encounters: [],
    notes: [],
    vitals: [],
  };
}

// ------------------------------------------------------------------- assembly

function build(): PatientFixture[] {
  const servicesRaw = findCsv("servicesListExport");
  const recipesRaw = findCsv("receipesListExport");
  if (!servicesRaw) return []; // no local CSVs → app runs on authored fixtures only
  const services = parseCSV(servicesRaw);
  const recipes = recipesRaw ? parseCSV(recipesRaw) : [];
  return TARGET_IDS.map((id) => buildPatient(id, services, recipes)).filter(
    (f): f is PatientFixture => f !== null,
  );
}

export const realPatients: PatientFixture[] = build();
