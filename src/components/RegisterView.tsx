import { useMemo, useState, type CSSProperties } from "react";
import { useDashboard } from "../state/DashboardContext";
import { useI18n } from "../i18n/i18n";
import type { EventCategory } from "../data/types";
import { CATEGORY_ORDER } from "../data/categories";
import { categoryColor } from "../theme/tokens";
import { CategoryIcon } from "./CategoryIcon";
import { ViewToggle, type TimelineView } from "./ViewToggle";
import tl from "./FocusTimeline.module.css";
import styles from "./RegisterView.module.css";

/**
 * The Register — the precise, accessible, printable companion to the age-ruler chart. A real
 * <table> of every event (respecting the active filters): sortable by any column, findable with the
 * browser's own Ctrl-F, colour-independent (status is spelled out, not just tinted). The last column
 * keeps a thread to the chart: a hairline showing where in the life each row sits.
 */

const YEAR_MS = 365.25 * 24 * 3600 * 1000;
const SPAN_CATS = new Set<EventCategory>(["diagnosis", "medication"]);

const CAT_LABEL: Record<EventCategory, string> = {
  diagnosis: "Diagnoses",
  medication: "Medications",
  bloodwork: "Bloodwork",
  treatment: "Treatments",
  procedure: "Procedures",
  imaging: "Imaging",
  immunization: "Immunizations",
  visit: "Visits",
  milestone: "Milestones",
};

type SortKey = "date" | "age" | "type" | "event";
type SortDir = "asc" | "desc";

interface Row {
  id: string;
  cat: EventCategory;
  title: string;
  dateMs: number;
  age: number;
  result: string | null;
  status: "scheduled" | "due" | "overdue" | null;
  startFrac: number;
  endFrac: number;
  isSpan: boolean;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function RegisterView({ view, onView }: { view: TimelineView; onView: (v: TimelineView) => void }) {
  const { patient, patientEvents, today, openEvent, selectedEventId, match, isFilterActive } = useDashboard();
  const { t, lang } = useI18n();
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: "date", dir: "desc" });

  const birthMs = new Date(patient.dob).getTime();

  const rows = useMemo<Row[]>(() => {
    const keep = (id: string) => !isFilterActive || match.matchIds.has(id);
    const kept = patientEvents.filter((e) => keep(e.id));
    // right edge of the life-line = the latest thing on record (covers future projections) or today
    const rightMs = Math.max(
      today,
      ...kept.map((e) => new Date(e.endDate ?? e.date).getTime()),
    );
    const span = Math.max(1, rightMs - birthMs);
    return kept.map((e) => {
      const dateMs = new Date(e.date).getTime();
      const isSpan = SPAN_CATS.has(e.category);
      const endMs = e.endDate ? new Date(e.endDate).getTime() : today;
      return {
        id: e.id,
        cat: e.category,
        title: e.title,
        dateMs,
        age: Math.max(0, Math.floor((dateMs - birthMs) / YEAR_MS)),
        result: e.values && e.values.length ? e.values.map((v) => `${v.label} ${v.value}`).join(" · ") : null,
        status: e.status && e.status !== "historical" ? e.status : null,
        startFrac: clamp01((dateMs - birthMs) / span),
        endFrac: clamp01(((isSpan ? endMs : dateMs) - birthMs) / span),
        isSpan,
      };
    });
  }, [patientEvents, isFilterActive, match, birthMs, today]);

  const sorted = useMemo(() => {
    const arr = [...rows];
    arr.sort((a, b) => {
      let c: number;
      if (sort.key === "type") c = CATEGORY_ORDER.indexOf(a.cat) - CATEGORY_ORDER.indexOf(b.cat) || a.dateMs - b.dateMs;
      else if (sort.key === "event") c = a.title.localeCompare(b.title) || a.dateMs - b.dateMs;
      else c = a.dateMs - b.dateMs; // date + age share the time axis
      return sort.dir === "asc" ? c : -c;
    });
    return arr;
  }, [rows, sort]);

  const onSort = (key: SortKey) =>
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "type" || key === "event" ? "asc" : "desc" },
    );

  const fmtDate = (ms: number) =>
    new Date(ms).toLocaleDateString(lang === "es" ? "es-ES" : "en-GB", { day: "numeric", month: "short", year: "numeric" });

  const arrow = (key: SortKey) => (sort.key === key ? (sort.dir === "asc" ? " ↑" : " ↓") : "");
  const ariaSort = (key: SortKey): "ascending" | "descending" | "none" =>
    sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none";

  const Header = ({ k, label, className }: { k: SortKey; label: string; className?: string }) => (
    <th aria-sort={ariaSort(k)} className={className}>
      <button type="button" className={styles.th} onClick={() => onSort(k)}>
        {label}
        {arrow(k)}
      </button>
    </th>
  );

  return (
    <div className={tl.wrap}>
      <div className={tl.head}>
        <div className={tl.headText}>
          <div className={tl.title}>
            {t("Timeline")} <span className={tl.concept}>{t("Sortable register")}</span>
            <ViewToggle view={view} onChange={onView} />
          </div>
          <div className={tl.sub}>
            {t("Sort by any column, or find anything with your browser's Ctrl-F. The last column shows where in life each row sits.")}
          </div>
        </div>
        <div className={styles.count}>{t("{n} events", { n: sorted.length })}</div>
      </div>

      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <Header k="date" label={t("Date")} />
              <Header k="age" label={t("Age")} className={styles.num} />
              <Header k="type" label={t("Type")} />
              <Header k="event" label={t("Event")} />
              <th>
                <span className={styles.thStatic}>{t("Result / Status")}</span>
              </th>
              <th className={styles.lifeCol}>
                <span className={styles.thStatic}>{t("In life")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr
                key={r.id}
                className={r.id === selectedEventId ? styles.rowSel : styles.row}
                onClick={() => openEvent(r.id)}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openEvent(r.id);
                  }
                }}
              >
                <td className={styles.date}>{fmtDate(r.dateMs)}</td>
                <td className={styles.num}>{r.age}</td>
                <td className={styles.type}>
                  <span className={styles.typeInner}>
                    <CategoryIcon cat={r.cat} size={13} color={categoryColor[r.cat]} className={styles.typeIcon} />
                    {t(CAT_LABEL[r.cat])}
                  </span>
                </td>
                <td className={styles.event}>{r.title}</td>
                <td className={styles.result}>
                  {r.status ? (
                    <span className={r.status === "overdue" ? styles.badgeOverdue : r.status === "due" ? styles.badgeDue : styles.badgeScheduled}>
                      {t(r.status === "overdue" ? "Overdue" : r.status === "due" ? "Due" : "Scheduled")}
                    </span>
                  ) : r.result ? (
                    <span className={styles.resultText}>{r.result}</span>
                  ) : (
                    <span className={styles.dash}>—</span>
                  )}
                </td>
                <td className={styles.life}>
                  <span className={styles.lifeTrack}>
                    {r.isSpan ? (
                      <span
                        className={styles.lifeBar}
                        style={{ left: `${r.startFrac * 100}%`, width: `${Math.max(1, (r.endFrac - r.startFrac) * 100)}%`, background: categoryColor[r.cat] } as CSSProperties}
                      />
                    ) : (
                      <span
                        className={styles.lifeMark}
                        style={{ left: `${r.startFrac * 100}%`, background: categoryColor[r.cat] } as CSSProperties}
                      />
                    )}
                  </span>
                </td>
              </tr>
            ))}
            {sorted.length === 0 && (
              <tr>
                <td colSpan={6} className={styles.empty}>
                  {t("No events match the current filters.")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
