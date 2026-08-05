import { useMemo } from "react";
import { useDashboard } from "../state/DashboardContext";
import { useMonitor } from "../state/MonitorContext";
import { useI18n } from "../i18n/i18n";
import { ageFromDob } from "../data/derive";
import { snapshotAt } from "../timeline/lanes";
import { eventsInWindow, summarizeWindow } from "../data/windowSummary";
import { laneColor } from "../theme/tokens";
import { Button } from "@astryxdesign/core/Button";
import { Badge } from "@astryxdesign/core/Badge";
import styles from "./SummaryPanel.module.css";

const fmt = (ms: number, lang: string) => new Date(ms).toLocaleDateString(lang === "es" ? "es-ES" : "en-US", { year: "numeric", month: "short", day: "numeric" });

/**
 * The at-a-glance answer — built to end the session without ever touching the timeline: active
 * problems, current meds, last visit, next thing due, and a few key trend sparklines. Also folds
 * in the identity fields the footer used to carry.
 */
export function SummaryPanel({ onClose }: { onClose: () => void }) {
  const { patient, patientEvents, timelineItems, today, openEvent, match, isFilterActive } = useDashboard();
  const { winStartMs, asOfMs } = useMonitor();
  const { t, lang } = useI18n();

  const snap = useMemo(() => snapshotAt(timelineItems, today, today), [timelineItems, today]);

  // Plain-language read of the patient's activity WITHIN the timeline's current viewing window (and the
  // active filters). Recomputes as the window is panned/zoomed (day-granular) or filters change.
  const windowSummary = useMemo(() => {
    if (!(asOfMs > winStartMs && asOfMs > 0)) return null; // window not reported yet
    const filtered = isFilterActive ? patientEvents.filter((e) => match.matchIds.has(e.id)) : patientEvents;
    const inView = eventsInWindow(filtered, winStartMs, asOfMs, today);
    return summarizeWindow(inView, winStartMs, asOfMs, patient, lang, isFilterActive);
  }, [patientEvents, winStartMs, asOfMs, match, isFilterActive, patient, lang, today]);

  const nextDue = useMemo(() => {
    const due = timelineItems
      .filter((i) => i.projection && i.dueDate)
      .sort((a, b) => a.dueDate!.getTime() - b.dueDate!.getTime());
    const overdue = due.filter((i) => i.status === "overdue");
    return (overdue[0] ?? due.find((i) => i.dueDate!.getTime() >= today)) ?? null;
  }, [timelineItems, today]);

  const lastSeen = patient.lastSeen ? new Date(patient.lastSeen).getTime() : null;

  return (
    <aside className={styles.panel} aria-label="Patient summary">
      <div className={styles.head}>
        <div>
          <div className={styles.name}>{patient.name}</div>
          <div className={styles.sub}>
            {ageFromDob(patient.dob)} {t("yrs")} · {t(patient.sex === "female" ? "Female" : "Male")} · {t("DOB")}{" "}
            {new Date(patient.dob).toLocaleDateString(lang === "es" ? "es-ES" : "en-US", { year: "numeric", month: "short", day: "numeric" })}
          </div>
        </div>
        <Button label={t("Hide summary")} variant="ghost" size="sm" onClick={onClose}>
          ⇥
        </Button>
      </div>

      <div className={styles.metaRow}>
        <span>
          <b>{t("Blood")}</b> {patient.bloodType ?? "—"}
        </span>
        <span>
          <b>{t("Provider")}</b> {patient.primaryProvider ?? "—"}
        </span>
      </div>

      <div className={styles.body}>
        {windowSummary && (
          <div className={styles.brief}>
            <div className={styles.briefHead}>
              <span className={styles.briefTitle}>{t("Activity in view")}</span>
              {isFilterActive && <Badge variant="neutral" label={t("filtered")} />}
            </div>
            <p className={styles.briefText}>{windowSummary}</p>
          </div>
        )}

        <div className={styles.kpis}>
          <div className={styles.kpi}>
            <span className={styles.kpiLabel}>{t("Last seen")}</span>
            <span className={styles.kpiVal}>{lastSeen ? fmt(lastSeen, lang) : "—"}</span>
          </div>
          <div className={nextDue?.status === "overdue" ? styles.kpiDanger : styles.kpi}>
            <span className={styles.kpiLabel}>{nextDue?.status === "overdue" ? t("Overdue") : t("Next due")}</span>
            <span className={styles.kpiVal}>
              {nextDue ? `${nextDue.label.replace(/\s*\(q\d+mo\)/, "")}` : t("Nothing due")}
              {nextDue?.dueDate ? ` · ${fmt(nextDue.dueDate.getTime(), lang)}` : ""}
            </span>
          </div>
        </div>

        <Section label={t("Active problems")} count={snap.problems.length}>
          {snap.problems.length === 0 ? (
            <div className={styles.none}>{t("None recorded")}</div>
          ) : (
            snap.problems.map((p) => (
              <button key={p.id} className={styles.item} onClick={() => openEvent(p.id)}>
                <span className={styles.dot} style={{ background: laneColor.problem }} />
                {p.label}
              </button>
            ))
          )}
        </Section>

        <Section label={t("Current medications")} count={snap.meds.length}>
          {snap.meds.length === 0 ? (
            <div className={styles.none}>{t("None")}</div>
          ) : (
            snap.meds.map((m) => (
              <button key={m.id} className={styles.item} onClick={() => openEvent(m.id)}>
                <span className={styles.dot} style={{ background: laneColor.medication }} />
                {m.label}
              </button>
            ))
          )}
        </Section>
      </div>
    </aside>
  );
}

function Section({ label, count, children }: { label: string; count?: number; children: React.ReactNode }) {
  return (
    <div className={styles.section}>
      <div className={styles.sectionLabel}>
        {label}
        {count != null && <Badge variant="neutral" label={count} />}
      </div>
      {children}
    </div>
  );
}
