import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  BodyRegion,
  ClinicalNote,
  Encounter,
  EventCategory,
  MedicalEvent,
  Patient,
  VitalReading,
} from "../data/types";
import {
  patients as allPatients,
  eventsForPatient,
  encountersForPatient,
  notesForPatient,
  vitalsForPatient,
} from "../fixtures";
import { CATEGORY_ORDER } from "../data/categories";
import { departmentsForEvent, DEPARTMENTS, type Department } from "../data/departments";
import { CURRENT_CLINICIAN, type Clinician, type EditAction, type EditEntry } from "../data/editPolicy";
import type { TimelineEvent } from "../timeline/model";
import { adaptEvents, adaptNotes, adaptVitals, projectionMarks } from "../timeline/adapt";
import { NOW } from "../timeline/now";
import { useI18n } from "../i18n/i18n";

/** Which events pass the active filters (drive fade/dim + auto-zoom + the "N matching" count). */
export interface MatchInfo {
  matchIds: Set<string>;
  matchCount: number;
  /** Date range (ms) of matched events, or null when nothing matches. */
  range: { start: number; end: number } | null;
}

interface DashboardValue {
  patients: Patient[];
  patient: Patient;
  patientEvents: MedicalEvent[];
  encounters: Encounter[];
  notes: ClinicalNote[];
  vitals: VitalReading[];
  addNote: (n: { date: string; author: string; body: string; pinnedToEventId?: string }) => void;
  /** All of the selected patient's events adapted to timeline marks (events + vitals + notes + projections). */
  timelineItems: TimelineEvent[];
  /** App-wide "now" (ms). */
  today: number;
  selectedPatientId: string;
  selectPatient: (id: string) => void;

  // Filters (all compose)
  activeCategories: Set<EventCategory>;
  toggleCategory: (c: EventCategory) => void;
  bodyRegion: BodyRegion | null;
  setBodyRegion: (r: BodyRegion | null) => void;
  /** Hospital area / specialty filter — narrows to events relevant to that department. */
  activeDepartment: Department | null;
  setDepartment: (d: Department | null) => void;
  /** Departments that actually have ≥1 event for the current patient (for the filter menu). */
  availableDepartments: { id: Department; label: string }[];
  search: string;
  setSearch: (s: string) => void;
  clearFilters: () => void;
  isFilterActive: boolean;
  /** Changes exactly when the filter/patient inputs change — the auto-zoom effect keys on it. */
  filterSignature: string;

  match: MatchInfo;

  // Detail panel
  selectedEventId: string | null;
  selectedEvent: MedicalEvent | null;
  openEvent: (id: string) => void;
  closeEvent: () => void;

  // Clinician edits — a mockup, append-only audit log (see data/editPolicy.ts). Nothing here is
  // persisted or enforced; a real deployment does both server-side.
  currentClinician: Clinician;
  editLog: EditEntry[];
  logEdit: (ev: MedicalEvent, action: EditAction, detail: string, reason?: string, newDose?: string) => void;
}

const Ctx = createContext<DashboardValue | null>(null);

export function useDashboard(): DashboardValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useDashboard must be used within <DashboardProvider>");
  return v;
}

const allCategories = (): Set<EventCategory> => new Set(CATEGORY_ORDER);

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [selectedPatientId, setSelectedPatientId] = useState<string>(allPatients[0].id);
  const [activeCategories, setActiveCategories] = useState<Set<EventCategory>>(allCategories);
  const [bodyRegion, setBodyRegion] = useState<BodyRegion | null>(null);
  const [activeDepartment, setDepartment] = useState<Department | null>(null);
  const [search, setSearch] = useState("");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  const { lang } = useI18n();

  const patient = useMemo(
    () => allPatients.find((p) => p.id === selectedPatientId)!,
    [selectedPatientId],
  );
  // Real clinic-data events carry Spanish `title`/`summary` + English `titleEn`/`summaryEn`. In EN mode
  // swap in the English so every downstream consumer (timeline, register, detail, search) is English;
  // ES mode keeps the source Spanish. Authored fixtures have no *En fields and pass through unchanged.
  const patientEvents = useMemo(() => {
    const evs = eventsForPatient(selectedPatientId);
    if (lang !== "en") return evs;
    return evs.map((e) =>
      e.titleEn || e.summaryEn || e.notesEn
        ? {
            ...e,
            title: e.titleEn ?? e.title,
            summary: e.summaryEn ?? e.summary,
            notes: e.notesEn ?? e.notes,
          }
        : e,
    );
  }, [selectedPatientId, lang]);
  // Precompute each event's departments once per patient (used by the specialty filter).
  const eventDepartments = useMemo(() => {
    const m = new Map<string, Set<Department>>();
    for (const e of patientEvents) m.set(e.id, departmentsForEvent(e));
    return m;
  }, [patientEvents]);
  const availableDepartments = useMemo(() => {
    const present = new Set<Department>();
    for (const set of eventDepartments.values()) for (const d of set) present.add(d);
    return DEPARTMENTS.filter((d) => present.has(d.id));
  }, [eventDepartments]);
  const encounters = useMemo(() => encountersForPatient(selectedPatientId), [selectedPatientId]);
  const vitals = useMemo(() => vitalsForPatient(selectedPatientId), [selectedPatientId]);
  const [extraNotes, setExtraNotes] = useState<ClinicalNote[]>([]);
  const [editLog, setEditLog] = useState<EditEntry[]>([]);
  const logEdit = useCallback(
    (ev: MedicalEvent, action: EditAction, detail: string, reason?: string, newDose?: string) => {
      setEditLog((prev) => [
        {
          id: `edit-${prev.length}-${Date.now()}`,
          at: Date.now(),
          by: CURRENT_CLINICIAN.name,
          byRole: CURRENT_CLINICIAN.role,
          eventId: ev.id,
          eventTitle: ev.title,
          action,
          detail,
          reason,
          newDose,
        },
        ...prev,
      ]);
    },
    [],
  );
  const notes = useMemo(
    () =>
      [
        ...notesForPatient(selectedPatientId),
        ...extraNotes.filter((n) => n.patientId === selectedPatientId),
      ].sort((a, b) => a.date.localeCompare(b.date)),
    [selectedPatientId, extraNotes],
  );
  const addNote = useCallback(
    (n: { date: string; author: string; body: string; pinnedToEventId?: string }) => {
      setExtraNotes((prev) => [
        ...prev,
        { id: `note-${prev.length}-${new Date(n.date).getTime()}`, patientId: selectedPatientId, ...n },
      ]);
    },
    [selectedPatientId],
  );

  const timelineItems = useMemo<TimelineEvent[]>(
    () => [
      ...adaptEvents(patientEvents),
      ...adaptVitals(vitals, selectedPatientId),
      ...adaptNotes(notes),
      ...projectionMarks(patientEvents, NOW),
    ],
    [patientEvents, vitals, notes, selectedPatientId],
  );

  const selectPatient = useCallback((id: string) => {
    setSelectedPatientId(id);
    setActiveCategories(allCategories());
    setBodyRegion(null);
    setDepartment(null);
    setSearch("");
    setSelectedEventId(null);
  }, []);

  const toggleCategory = useCallback((c: EventCategory) => {
    setActiveCategories((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });
  }, []);

  const clearFilters = useCallback(() => {
    setActiveCategories(allCategories());
    setBodyRegion(null);
    setDepartment(null);
    setSearch("");
  }, []);

  const query = search.trim().toLowerCase();
  const isFilterActive =
    activeCategories.size !== CATEGORY_ORDER.length ||
    bodyRegion !== null ||
    activeDepartment !== null ||
    query !== "";

  const match = useMemo<MatchInfo>(() => {
    const ids = new Set<string>();
    let min = Infinity;
    let max = -Infinity;
    for (const e of patientEvents) {
      if (!activeCategories.has(e.category)) continue; // hidden lane
      const okRegion = !bodyRegion || e.bodyRegion === bodyRegion;
      const okSearch =
        !query ||
        e.title.toLowerCase().includes(query) ||
        e.summary.toLowerCase().includes(query);
      const okDept = !activeDepartment || (eventDepartments.get(e.id)?.has(activeDepartment) ?? false);
      if (okRegion && okSearch && okDept) {
        ids.add(e.id);
        const t = new Date(e.date).getTime();
        if (t < min) min = t;
        if (t > max) max = t;
      }
    }
    return {
      matchIds: ids,
      matchCount: ids.size,
      range: ids.size ? { start: min, end: max } : null,
    };
  }, [patientEvents, activeCategories, bodyRegion, activeDepartment, eventDepartments, query]);

  const filterSignature = useMemo(
    () =>
      `${selectedPatientId}|${[...activeCategories].sort().join(",")}|${bodyRegion ?? ""}|${activeDepartment ?? ""}|${query}`,
    [selectedPatientId, activeCategories, bodyRegion, activeDepartment, query],
  );

  const selectedEvent = useMemo(
    () => patientEvents.find((e) => e.id === selectedEventId) ?? null,
    [patientEvents, selectedEventId],
  );

  const value: DashboardValue = {
    patients: allPatients,
    patient,
    patientEvents,
    encounters,
    notes,
    vitals,
    addNote,
    timelineItems,
    today: NOW,
    selectedPatientId,
    selectPatient,
    activeCategories,
    toggleCategory,
    bodyRegion,
    setBodyRegion,
    activeDepartment,
    setDepartment,
    availableDepartments,
    search,
    setSearch,
    clearFilters,
    isFilterActive,
    filterSignature,
    match,
    selectedEventId,
    selectedEvent,
    openEvent: setSelectedEventId,
    closeEvent: () => setSelectedEventId(null),
    currentClinician: CURRENT_CLINICIAN,
    editLog,
    logEdit,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
