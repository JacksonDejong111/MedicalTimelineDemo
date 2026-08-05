/**
 * Spanish → English translation for the real clinic data (see realFixtures.ts). The source records
 * are Spanish; the fixtures keep the Spanish as the canonical `title`/`summary` (shown in ES mode) and
 * carry an English `titleEn`/`summaryEn` (shown in EN mode). This module does the term translation.
 *
 * It is best-effort, not a full MT system: a phrase table covers the frequent service names exactly,
 * a word table handles the long tail compositionally, and anything unknown falls back to the English
 * specialty label supplied by the caller. Good enough for a demo; never claimed to be clinically exact.
 */

/** Strip accents + lowercase + collapse whitespace, for case/accent-insensitive matching. */
const norm = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

export const MONTHS_ES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// Exact service-name → English (keys are normalized). Covers the high-frequency titles in the data.
const PHRASES: Record<string, string> = {
  consulta: "Consultation",
  revision: "Follow-up review",
  videoconsulta: "Video consultation",
  "consulta de enfermeria": "Nursing consultation",
  "prescripcion de analitica": "Lab test order",
  "extraccion sangre": "Blood draw",
  "extraccion sangre / entrega orina": "Blood draw / urine sample",
  "extraccion sangre y entrega orina": "Blood draw & urine sample",
  obturacion: "Dental filling",
  "examen inicial oral y diagnostico": "Initial oral exam & diagnosis",
  "extraccion dental simple": "Simple tooth extraction",
  "apertura y drenaje pulpar (cura de urgencia)": "Pulp opening & drainage (emergency)",
  quiropodia: "Chiropody (foot care)",
  "una encarnada no complicada (por una)": "Ingrown toenail (uncomplicated)",
  "una encarnada no complicada (por consulta)": "Ingrown toenail (uncomplicated)",
  "sesion fisioterapia manual medica": "Manual physiotherapy session",
  "tratamiento combinado de rehabilitacion (por sesion) - ft": "Combined rehabilitation therapy (per session)",
  "tratamiento combinado de rehabilitacion (10 sesiones)": "Combined rehabilitation therapy (10 sessions)",
  "tratamiento combinado de rehabilitacion (5 sesiones)": "Combined rehabilitation therapy (5 sessions)",
  "tratamiento combinado de rehabilitacion (20 sesiones)": "Combined rehabilitation therapy (20 sessions)",
  "bono 10 sesiones": "10-session package",
  "1 clase semanal (por mes)": "1 class per week (monthly)",
  "2 clases semanales (por mes)": "2 classes per week (monthly)",
  "pilates individual (por clase)": "Individual Pilates (per class)",
  "aerosolterapia, aerosoles (sesion)": "Nebulizer therapy (session)",
  "ventiloterapia y aerosoles con aparatos. de p.p.i.i., o aerosoles ultrasonicos (por sesion)":
    "Ventilation & ultrasonic nebulizer therapy (session)",
  "audiometria automatica. impedanciometria": "Automated audiometry / impedance",
  "audiometria infantil. cualquier tecnica": "Pediatric audiometry",
  timpanometria: "Tympanometry",
  flujometria: "Flowmetry",
  "densitometria osea": "Bone densitometry",
  "electrocardiografia e informe": "ECG with report",
  "ecografia urologica (reno-vesico-prostatica)": "Urological ultrasound (renal/bladder/prostate)",
  "cuerpo extrano en oido. tratamiento quirurgico": "Foreign body in ear — surgical removal",
  "exploracion fibroscopica de cavum y laringe, salpingoscopia": "Fibrescopic exam of nasopharynx & larynx",
  "sesion psicoterapia de familia": "Family psychotherapy session",
  "sesion psicoterapia individual (sesion 45 minutos)": "Individual psychotherapy (45 min)",
  "sesion psicoterapia infantil (sesion 45 minutos)": "Child psychotherapy (45 min)",
  "sesion psicoterapia de pareja": "Couples psychotherapy session",
  "consulta informativa prediagnostica": "Pre-diagnostic information visit",
  "consulta informativa": "Information visit",
  "consulta personalizada (estudio y dieta)": "Personalized consult (assessment & diet)",
  "revisiones y seguimiento de dieta": "Diet review & follow-up",
  "consulta profesional ortodoncia": "Orthodontic consultation",
  "consulta profesional": "Professional consultation",
  "limpieza de boca (primera anual)": "Dental cleaning (annual)",
  "administracion de fluoruros y/o desensibilizantes": "Fluoride / desensitizer application",
  "acondicionado de tejidos protesis removibles": "Removable-prosthesis tissue conditioning",
  "drenaje linfatico": "Lymphatic drainage",
  biomodelo: "Biomodel",
  "muestra adicional compleja": "Additional complex sample",
  "21-hidroxilasa anticuerpos": "21-hydroxylase antibodies",
  "perfil basico-dentybasi": "Basic panel",
  "perfil anemico-dentyanem": "Anemia panel",
  "examen implantologico": "Implant assessment",
  "radiografia lateral (telerradiografia)": "Lateral radiograph (teleradiography)",
  "radiografia oclusal": "Occlusal radiograph",
  "analisis cefalometrico on-line": "Cephalometric analysis",
  "ecocardiograma + doppler": "Echocardiogram + Doppler",
  "ecografia doppler color": "Colour Doppler ultrasound",
};

// Word-level fallback (whole-word, case/accent-insensitive) for anything not in PHRASES.
const WORDS: [string, string][] = [
  ["consulta", "consultation"], ["revision", "review"], ["videoconsulta", "video consult"],
  ["sesion", "session"], ["sesiones", "sessions"], ["tratamiento", "treatment"], ["combinado", "combined"],
  ["rehabilitacion", "rehabilitation"], ["fisioterapia", "physiotherapy"], ["psicoterapia", "psychotherapy"],
  ["individual", "individual"], ["infantil", "pediatric"], ["familia", "family"], ["pareja", "couples"],
  ["extraccion", "extraction"], ["sangre", "blood"], ["orina", "urine"], ["entrega", "sample"],
  ["analitica", "lab test"], ["analisis", "analysis"], ["perfil", "panel"], ["anticuerpos", "antibodies"],
  ["dental", "dental"], ["oral", "oral"], ["boca", "mouth"], ["diente", "tooth"], ["dientes", "teeth"],
  ["obturacion", "filling"], ["endodoncia", "root canal"], ["extraccion dental", "tooth extraction"],
  ["limpieza", "cleaning"], ["examen", "exam"], ["diagnostico", "diagnosis"], ["inicial", "initial"],
  ["urgencia", "emergency"], ["quirurgico", "surgical"], ["quirurgica", "surgical"], ["cirugia", "surgery"],
  ["biopsia", "biopsy"], ["drenaje", "drainage"], ["infiltracion", "injection"], ["sutura", "suture"],
  ["ecografia", "ultrasound"], ["ecocardiograma", "echocardiogram"], ["radiografia", "radiograph"],
  ["densitometria", "densitometry"], ["osea", "bone"], ["electrocardiografia", "ECG"], ["informe", "report"],
  ["audiometria", "audiometry"], ["timpanometria", "tympanometry"], ["flujometria", "flowmetry"],
  ["automatica", "automated"], ["impedanciometria", "impedance"], ["exploracion", "examination"],
  ["oido", "ear"], ["nariz", "nose"], ["garganta", "throat"], ["laringe", "larynx"], ["cavum", "nasopharynx"],
  ["cuerpo extrano", "foreign body"], ["quiropodia", "chiropody"], ["una", "toenail"], ["encarnada", "ingrown"],
  ["podologia", "podiatry"], ["nutricion", "nutrition"], ["dieta", "diet"], ["seguimiento", "follow-up"],
  ["enfermeria", "nursing"], ["prescripcion", "prescription"], ["aerosolterapia", "nebulizer therapy"],
  ["aerosoles", "aerosols"], ["ultrasonicos", "ultrasonic"], ["clase", "class"], ["semanal", "weekly"],
  ["semanales", "weekly"], ["mes", "month"], ["bono", "package"], ["revisiones", "reviews"],
  ["personalizada", "personalized"], ["informativa", "information"], ["prediagnostica", "pre-diagnostic"],
  ["ortodoncia", "orthodontics"], ["profesional", "professional"], ["fluoruros", "fluoride"],
  ["desensibilizantes", "desensitizers"], ["protesis", "prosthesis"], ["removibles", "removable"],
  ["tejidos", "tissue"], ["linfatico", "lymphatic"], ["urologica", "urological"], ["renal", "renal"],
  ["prostatica", "prostate"], ["vesico", "bladder"], ["color", "colour"], ["lateral", "lateral"],
  ["oclusal", "occlusal"], ["cefalometrico", "cephalometric"], ["por", "per"], ["y", "and"],
  // pharmaceutical form words (for medication `notes` = the full product string)
  ["microgramos", "micrograms"], ["microgramo", "microgram"], ["miligramos", "milligrams"],
  ["comprimidos", "tablets"], ["comprimido", "tablet"], ["capsulas", "capsules"], ["capsula", "capsule"],
  ["sublinguales", "sublingual"], ["sublingual", "sublingual"], ["sobres", "sachets"], ["sobre", "sachet"],
  ["polvo", "powder"], ["solucion", "solution"], ["suspension", "suspension"], ["inyectable", "injectable"],
  ["jeringas", "syringes"], ["jeringa", "syringe"], ["precargadas", "prefilled"], ["precargada", "prefilled"],
  ["granulado", "granules"], ["efervescente", "effervescent"], ["recubiertos", "coated"], ["recubierto", "coated"],
  ["pelicula", "film"], ["frasco", "bottle"], ["gotas", "drops"], ["jarabe", "syrup"], ["crema", "cream"],
  ["pomada", "ointment"], ["unidades", "units"], ["tipo", "type"], ["duras", "hard"], ["blandas", "soft"],
  ["absorbente", "absorbent"], ["inc", "inc."], ["orina", "urine"],
];
const WORD_RE: [RegExp, string][] = WORChoose(WORDS);
function WORChoose(list: [string, string][]): [RegExp, string][] {
  // longest-first so multiword phrases win over their component words
  return [...list]
    .sort((a, b) => b[0].length - a[0].length)
    .map(([es, en]) => [new RegExp(`(?<![\\p{L}])${es.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "giu"), en]);
}

const tidy = (s: string): string => {
  const out = s.replace(/\s+/g, " ").trim();
  return out ? out.charAt(0).toUpperCase() + out.slice(1) : out;
};

/** Translate a service name to English. Falls back to `specialtyEn` when little/nothing is known. */
export function translateServiceEn(es: string, specialtyEn: string): string {
  const key = norm(es);
  if (PHRASES[key]) return PHRASES[key];
  let out = es.normalize("NFD").replace(/[̀-ͯ]/g, "");
  for (const [re, en] of WORD_RE) out = out.replace(re, en);
  // If translation barely changed the string (mostly unknown Spanish), prefer the specialty label.
  const changed = norm(out) !== norm(es);
  return changed ? tidy(out) : specialtyEn;
}

// Medication root (normalized first significant word) → English name.
const DRUGS: Record<string, string> = {
  ibuprofeno: "Ibuprofen", paracetamol: "Paracetamol", fentanilo: "Fentanyl", ketoprofeno: "Ketoprofen",
  metamizol: "Metamizole", nolotil: "Metamizole (Nolotil)", amoxicilina: "Amoxicillin", augmentine: "Amoxicillin/clavulanate",
  acetilcisteina: "Acetylcysteine", canagliflozina: "Canagliflozin", escitalopram: "Escitalopram",
  rosuvastatina: "Rosuvastatin", tinzaparina: "Tinzaparin", selegilina: "Selegiline", amikacina: "Amikacin",
  acamprosato: "Acamprosate", rivotril: "Clonazepam (Rivotril)", frenadol: "Cold & flu remedy (Frenadol)",
  anticatarral: "Cold remedy", serenity: "Incontinence pads", parafina: "Paraffin", aceite: "Essential oil",
  "algeldrato/magnesio": "Antacid (algeldrate/magnesium)", "nomegestrol/estradiol": "Nomegestrol/estradiol",
  hemicraneal: "Analgesic (Hemicraneal)", tarbis: "Ibuprofen", meningitis: "Meningitis vaccine",
};

// Whole-word regexes for drug roots (longest-first), for translating full product strings in notes.
const DRUG_RE: [RegExp, string][] = Object.entries(DRUGS)
  .filter(([k]) => !k.includes("/"))
  .sort((a, b) => b[0].length - a[0].length)
  .map(([es, en]) => [new RegExp(`(?<![\\p{L}])${es}(?![\\p{L}])`, "giu"), en]);

/** Translate a full medication product string (used for `notes`) — drug root + pharmaceutical words. */
export function translateNotesEn(es: string): string {
  let out = es.normalize("NFD").replace(/[̀-ͯ]/g, "");
  for (const [re, en] of DRUG_RE) out = out.replace(re, en);
  for (const [re, en] of WORD_RE) out = out.replace(re, en);
  return tidy(out);
}

/** Translate a medication product name to a concise English drug name (keeps dose/strength numbers). */
export function translateDrugEn(es: string): string {
  const first = norm(es).split(/[ ,/]/)[0];
  const firstTwo = norm(es).split(/[ ,]/).slice(0, 1).join(" ");
  const root = DRUGS[norm(es).split(" ")[0]] ?? DRUGS[first] ?? DRUGS[firstTwo];
  const dose = es.match(/\d[\d.,]*\s*(mg|g|ml|ui|mcg|%)/i)?.[0];
  if (root) return dose ? `${root} ${dose.replace(/\s+/g, "")}` : root;
  return tidy(es.normalize("NFD").replace(/[̀-ͯ]/g, ""));
}
