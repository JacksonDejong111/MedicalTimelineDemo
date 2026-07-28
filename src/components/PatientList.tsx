import { useMemo, useState } from "react";
import { useDashboard } from "../state/DashboardContext";
import { useI18n } from "../i18n/i18n";
import { ageFromDob } from "../data/derive";
import type { Sex } from "../data/types";
import { eventsForPatient, encountersForPatient } from "../fixtures";
import { workQueueMeta } from "../timeline/queries";
import { NOW } from "../timeline/now";
import styles from "./PatientList.module.css";

type AgeBand = "all" | "u40" | "mid" | "senior";
const AGE_BANDS: { id: AgeBand; label: string }[] = [
  { id: "all", label: "All" },
  { id: "u40", label: "<40" },
  { id: "mid", label: "40–64" },
  { id: "senior", label: "65+" },
];
const inBand = (age: number, b: AgeBand): boolean =>
  b === "all" ||
  (b === "u40" && age < 40) ||
  (b === "mid" && age >= 40 && age < 65) ||
  (b === "senior" && age >= 65);

type SortId = "overdue" | "lastSeen" | "name";
const SORTS: { id: SortId; label: string }[] = [
  { id: "overdue", label: "Needs attention" },
  { id: "lastSeen", label: "Last seen" },
  { id: "name", label: "Name" },
];

const initials = (name: string): string =>
  name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");
const fmt = (ms: number, lang: string) => new Date(ms).toLocaleDateString(lang === "es" ? "es-ES" : "en-US", { month: "short", day: "numeric", year: "numeric" });

/** The sidebar is a work queue — "who needs me", not "show me Margaret". */
export function PatientList() {
  const { patients, selectedPatientId, selectPatient } = useDashboard();
  const { t, lang } = useI18n();
  const [query, setQuery] = useState("");
  const [sex, setSex] = useState<"all" | Sex>("all");
  const [band, setBand] = useState<AgeBand>("all");
  const [sort, setSort] = useState<SortId>("overdue");
  const [chips, setChips] = useState({ careGap: false, overdueScreening: false, discharged: false });

  // Triage metadata + searchable med names, per patient.
  const meta = useMemo(() => {
    const m = new Map<string, ReturnType<typeof workQueueMeta> & { meds: string[] }>();
    for (const p of patients) {
      const events = eventsForPatient(p.id);
      m.set(p.id, {
        ...workQueueMeta(events, encountersForPatient(p.id), p, NOW),
        meds: events.filter((e) => e.category === "medication").map((e) => e.title.toLowerCase()),
      });
    }
    return m;
  }, [patients]);

  const toggleChip = (k: keyof typeof chips) => setChips((c) => ({ ...c, [k]: !c[k] }));

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = patients.filter((p) => {
      const md = meta.get(p.id)!;
      if (sex !== "all" && p.sex !== sex) return false;
      if (!inBand(ageFromDob(p.dob), band)) return false;
      if (chips.careGap && !md.careGap) return false;
      if (chips.overdueScreening && !md.overdueScreening) return false;
      if (chips.discharged && !md.recentlyDischarged) return false;
      if (q) {
        const hit =
          p.name.toLowerCase().includes(q) ||
          p.conditions.some((c) => c.toLowerCase().includes(q)) ||
          md.meds.some((m) => m.includes(q));
        if (!hit) return false;
      }
      return true;
    });
    return filtered.sort((a, b) => {
      const ma = meta.get(a.id)!;
      const mb = meta.get(b.id)!;
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "overdue") return mb.overdue - ma.overdue || (mb.lastSeenMs ?? 0) - (ma.lastSeenMs ?? 0);
      return (mb.lastSeenMs ?? 0) - (ma.lastSeenMs ?? 0);
    });
  }, [patients, meta, query, sex, band, sort, chips]);

  const onKeyNav = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const idx = shown.findIndex((p) => p.id === selectedPatientId);
    const next = e.key === "ArrowDown" ? idx + 1 : idx - 1;
    const target = shown[Math.max(0, Math.min(shown.length - 1, next))];
    if (target) selectPatient(target.id);
  };

  const CHIP_DEFS: { id: keyof typeof chips; label: string }[] = [
    { id: "careGap", label: "Care gaps" },
    { id: "overdueScreening", label: "Overdue screening" },
    { id: "discharged", label: "Recently discharged" },
  ];

  return (
    <div className={styles.wrap}>
      <div className={styles.brand}>
        <span className={styles.logo} aria-hidden>
          <span className={styles.logoV} />
          <span className={styles.logoH} />
        </span>
        <span className={styles.brandWord}>{t("Patient Timeline")}</span>
      </div>

      <div className={styles.controls}>
        <input
          className={styles.search}
          placeholder={t("Search name, condition, medication")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search patients"
        />
        <div className={styles.sortRow}>
          <span className={styles.sortLabel}>{t("Sort")}</span>
          <select
            className={styles.sortSelect}
            value={sort}
            onChange={(e) => setSort(e.target.value as SortId)}
            aria-label="Sort patients"
          >
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {t(s.label)}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.chipRow} role="group" aria-label="Filter queue">
          {CHIP_DEFS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={chips[c.id] ? styles.qchipOn : styles.qchip}
              aria-pressed={chips[c.id]}
              onClick={() => toggleChip(c.id)}
            >
              {t(c.label)}
            </button>
          ))}
        </div>
        <div className={styles.segRow} role="group" aria-label="Filter by sex">
          {(["all", "female", "male"] as const).map((s) => (
            <button
              key={s}
              type="button"
              className={sex === s ? styles.segOn : styles.seg}
              aria-pressed={sex === s}
              onClick={() => setSex(s)}
            >
              {s === "all" ? t("All") : s === "female" ? t("Female") : t("Male")}
            </button>
          ))}
        </div>
        <div className={styles.segRow} role="group" aria-label="Filter by age">
          {AGE_BANDS.map((b) => (
            <button
              key={b.id}
              type="button"
              className={band === b.id ? styles.segOn : styles.seg}
              aria-pressed={band === b.id}
              onClick={() => setBand(b.id)}
            >
              {t(b.label)}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.count}>{t(shown.length === 1 ? "{n} patient" : "{n} patients", { n: shown.length })}</div>

      <div className={styles.list} role="listbox" aria-label="Patients" tabIndex={0} onKeyDown={onKeyNav}>
        {shown.map((p) => {
          const active = p.id === selectedPatientId;
          const md = meta.get(p.id)!;
          return (
            <button
              key={p.id}
              type="button"
              role="option"
              aria-selected={active}
              className={active ? styles.itemOn : styles.item}
              onClick={() => selectPatient(p.id)}
            >
              <span className={styles.avatar}>
                {initials(p.name)}
                {md.overdue > 0 && (
                  <span className={styles.overdue} title={`${md.overdue} overdue`}>
                    {md.overdue}
                  </span>
                )}
              </span>
              <span className={styles.info}>
                <span className={styles.name}>{p.name}</span>
                <span className={styles.sub}>
                  {ageFromDob(p.dob)} · {p.sex === "female" ? "F" : "M"} · {p.conditions[0]}
                </span>
                <span className={styles.queueMeta}>
                  {md.recentlyDischarged && <span className={styles.tagDischarge}>{t("Discharged")}</span>}
                  <span>{t("Seen {date}", { date: md.lastSeenMs ? fmt(md.lastSeenMs, lang) : "—" })}</span>
                </span>
              </span>
            </button>
          );
        })}
        {shown.length === 0 && <div className={styles.none}>{t("No patients match.")}</div>}
      </div>
    </div>
  );
}
