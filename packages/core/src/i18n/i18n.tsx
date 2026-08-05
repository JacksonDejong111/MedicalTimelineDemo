import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

/**
 * Lightweight i18n for the UI chrome (labels, buttons, section headings). It is deliberately keyed by
 * the ENGLISH string, so a component can wrap text with `t("Diagnoses")` and the Spanish comes from
 * the dictionary below — anything not translated falls back to English gracefully. Clinical FIXTURE
 * data (patient names, drug names like "Metformin 500mg", event titles) is intentionally NOT
 * translated: it's record data, not interface language.
 */
export type Lang = "en" | "es";

// English key → Spanish. `{name}` placeholders are filled by t(key, vars).
const ES: Record<string, string> = {
  // ── sidebar / patient list ──
  "Patient Timeline": "Historia del Paciente",
  "Search name, condition, medication": "Buscar nombre, afección, medicamento",
  Sort: "Ordenar",
  "Needs attention": "Requiere atención",
  "Last seen": "Última visita",
  Name: "Nombre",
  "Care gaps": "Brechas asistenciales",
  "Overdue screening": "Cribado vencido",
  "Recently discharged": "Alta reciente",
  All: "Todos",
  Female: "Mujer",
  Male: "Hombre",
  Discharged: "Alta",
  "Seen {date}": "Visto {date}",
  "{n} patients": "{n} pacientes",
  "{n} patient": "{n} paciente",
  "No patients match.": "Ningún paciente coincide.",

  // ── masthead / monitor ──
  "LIVE · CASE MONITOR": "EN VIVO · MONITOR CLÍNICO",
  "REC {year}": "REG {year}",
  "REPLAY · AS OF {date}": "REPETICIÓN · AL {date}",
  ACTIVE: "ACTIVOS",
  MEDS: "MEDIC.",
  OVERDUE: "VENCIDOS",
  "⚠ OVERDUE": "⚠ VENCIDOS",
  "⟲ REPLAY": "⟲ REPETICIÓN",
  LIVE: "EN VIVO",
  Summary: "Resumen",
  "No active problems": "Sin problemas activos",

  // ── filter bar / categories (plural chip labels) ──
  Diagnoses: "Diagnósticos",
  Medications: "Medicamentos",
  "Bloodwork & Labs": "Análisis y laboratorio",
  Treatments: "Tratamientos",
  "Procedures & Surgery": "Procedimientos y cirugía",
  Imaging: "Imágenes",
  Immunizations: "Vacunas",
  Visits: "Consultas",
  Milestones: "Hitos",
  "All specialties": "Todas las especialidades",
  "All regions": "Todas las regiones",
  "Search events…": "Buscar eventos…",
  "{n} matching": "{n} coincidencias",

  // ── legend / lane names (singular category labels) ──
  Bloodwork: "Análisis",
  Procedures: "Procedimientos",

  // ── focus timeline ──
  Timeline: "Cronología",
  "Recent focus + age ruler": "Enfoque reciente + regla de edad",
  "{years} years in view ({from}–{to}) · scroll to zoom": "{years} años a la vista ({from}–{to}) · desplázate para hacer zoom",
  Recenter: "Recentrar",
  "Zoom in": "Acercar",
  "Zoom out": "Alejar",
  "Activity in view": "Actividad a la vista",
  filtered: "filtrado",

  // ── set-up-your-view gate ──
  "Set up your view": "Configura tu vista",
  "Set up view": "Configurar vista",
  "Choose what to focus on for {name} — a specialist rarely needs every event. You can change this anytime.":
    "Elige en qué centrarte para {name}: un especialista rara vez necesita cada evento. Puedes cambiarlo cuando quieras.",
  "Area of care": "Área de atención",
  "All areas": "Todas las áreas",
  "Event types": "Tipos de evento",
  "Showing {shown} of {total} events": "Mostrando {shown} de {total} eventos",
  "Show everything": "Mostrar todo",
  "View timeline": "Ver cronología",
  Close: "Cerrar",
  "IN DETAIL · {from}–{to}": "EN DETALLE · {from}–{to}",
  "WHOLE LIFE · drag to focus": "VIDA COMPLETA · arrastra para enfocar",
  Age: "Edad",
  Year: "Año",
  now: "ahora",
  NOW: "AHORA",
  "No events in this window — drag the blue box to a period with activity.":
    "Sin eventos en esta ventana — arrastra el recuadro azul a un periodo con actividad.",

  // ── register (table) view ──
  "Timeline view": "Vista de cronología",
  Chart: "Gráfico",
  Register: "Registro",
  "Sortable register": "Registro ordenable",
  "Sort by any column, or find anything with your browser's Ctrl-F. The last column shows where in life each row sits.":
    "Ordena por cualquier columna, o busca con Ctrl-F del navegador. La última columna muestra en qué punto de la vida está cada fila.",
  "{n} events": "{n} eventos",
  Date: "Fecha",
  Type: "Tipo",
  Event: "Evento",
  "Result / Status": "Resultado / Estado",
  "In life": "En la vida",
  Scheduled: "Programado",
  Due: "Pendiente",
  "No events match the current filters.": "Ningún evento coincide con los filtros actuales.",

  // ── summary panel ──
  Blood: "Sangre",
  Provider: "Médico",
  yrs: "años",
  DOB: "F. nac.",
  Overdue: "Vencido",
  "Next due": "Próximo",
  "Nothing due": "Nada pendiente",
  "Active problems": "Problemas activos",
  "None recorded": "Ninguno registrado",
  "Current medications": "Medicación actual",
  None: "Ninguna",
  "Hide summary": "Ocultar resumen",

  // ── allergy banner ──
  Allergies: "Alergias",
  "No known drug allergies": "Sin alergias medicamentosas conocidas",

  // ── detail panel ──
  "read-only": "solo lectura",
  Results: "Resultados",
  Documents: "Documentos",
  Notes: "Notas",
  "Body region": "Región corporal",
  Location: "Ubicación",
  "Record actions": "Acciones sobre el registro",
  "Add annotation": "Añadir anotación",
  "Adjust dose": "Ajustar dosis",
  "Amend entry": "Corregir entrada",
  Discontinue: "Suspender",
  "Mark resolved": "Marcar resuelto",
  "Flag entered-in-error": "Marcar como error",
  Discontinued: "Suspendido",
  Resolved: "Resuelto",
  "Entered in error": "Ingresado por error",
  Cancel: "Cancelar",
  "Save annotation": "Guardar anotación",
  "Save amendment": "Guardar corrección",
  "Confirm · {btn}": "Confirmar · {btn}",
  "Edit history · audit trail": "Historial de cambios · auditoría",

  // ── filter bar extras ──
  matching: "coincidencias",
  Clear: "Limpiar",

  // ── specialties / departments ──
  "Primary Care": "Atención primaria",
  Cardiology: "Cardiología",
  Endocrinology: "Endocrinología",
  Nephrology: "Nefrología",
  Pulmonology: "Neumología",
  Gastroenterology: "Gastroenterología",
  Neurology: "Neurología",
  Ophthalmology: "Oftalmología",
  Hematology: "Hematología",
  Rheumatology: "Reumatología",
  Urology: "Urología",
  Orthopedics: "Ortopedia",
  Dermatology: "Dermatología",
  "Radiology / Imaging": "Radiología / Imágenes",
  Laboratory: "Laboratorio",

  // ── body regions ──
  Head: "Cabeza",
  Brain: "Cerebro",
  Eyes: "Ojos",
  Ears: "Oídos",
  "Mouth & Throat": "Boca y garganta",
  Neck: "Cuello",
  "Chest & Heart": "Tórax y corazón",
  Lungs: "Pulmones",
  "Abdomen & Stomach": "Abdomen y estómago",
  Liver: "Hígado",
  Kidneys: "Riñones",
  "Back & Spine": "Espalda y columna",
  Arms: "Brazos",
  Hands: "Manos",
  Legs: "Piernas",
  Feet: "Pies",
  Skin: "Piel",
  "Blood & Systemic": "Sangre y sistémico",
};

interface I18nState {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const Ctx = createContext<I18nState | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const s = localStorage.getItem("lang");
      return s === "es" || s === "en" ? s : "en";
    } catch {
      return "en";
    }
  });
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem("lang", l);
    } catch {
      /* ignore */
    }
  }, []);
  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      let s = lang === "es" ? (ES[key] ?? key) : key;
      if (vars) for (const k in vars) s = s.split(`{${k}}`).join(String(vars[k]));
      return s;
    },
    [lang],
  );
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18nState {
  const c = useContext(Ctx);
  if (!c) throw new Error("useI18n must be used within I18nProvider");
  return c;
}
