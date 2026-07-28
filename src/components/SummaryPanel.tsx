import { useMemo } from "react";
import { useDashboard } from "../state/DashboardContext";
import { ageFromDob } from "../data/derive";
import { groupByAnalyte, snapshotAt } from "../timeline/lanes";
import type { TimelineEvent } from "../timeline/model";
import { laneColor } from "../theme/tokens";
import { v as tokens } from "../theme/vars";
import styles from "./SummaryPanel.module.css";

const fmt = (ms: number) => new Date(ms).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

/** A tiny inline trend for one analyte series (last-N points), colored by abnormality. */
function Sparkline({ pts, color }: { pts: TimelineEvent[]; color: string }) {
  const vals = pts.filter((p) => p.value != null).slice(-12);
  const last = vals[vals.length - 1];
  const W = 68;
  const H = 22;
  if (vals.length === 0 || !last) return null;
  const nums = vals.map((p) => p.value!);
  const lo = Math.min(...nums);
  const hi = Math.max(...nums);
  const span = hi - lo || 1;
  const x = (i: number) => (vals.length === 1 ? W / 2 : (i / (vals.length - 1)) * (W - 4) + 2);
  const y = (v: number) => H - 3 - ((v - lo) / span) * (H - 6);
  const line = vals.map((p, i) => `${x(i)},${y(p.value!)}`).join(" ");
  return (
    <div className={styles.spark}>
      <div className={styles.sparkTop}>
        <span className={styles.sparkName}>{last.label}</span>
        <span className={last.abnormal ? styles.sparkValAbn : styles.sparkVal}>
          {last.value}
          {last.value2 != null ? "/" + last.value2 : ""}
          {last.unit ? " " + last.unit : ""}
        </span>
      </div>
      <svg width={W} height={H} className={styles.sparkSvg} aria-hidden>
        {vals.length >= 2 && <polyline points={line} fill="none" stroke={color} strokeWidth={1.4} />}
        <circle cx={x(vals.length - 1)} cy={y(last.value!)} r={2} fill={last.abnormal ? tokens.abnormal : color} />
      </svg>
    </div>
  );
}

/**
 * The at-a-glance answer — built to end the session without ever touching the timeline: active
 * problems, current meds, last visit, next thing due, and a few key trend sparklines. Also folds
 * in the identity fields the footer used to carry.
 */
export function SummaryPanel({ onClose }: { onClose: () => void }) {
  const { patient, timelineItems, today, openEvent } = useDashboard();

  const snap = useMemo(() => snapshotAt(timelineItems, today, today), [timelineItems, today]);

  const nextDue = useMemo(() => {
    const due = timelineItems
      .filter((i) => i.projection && i.dueDate)
      .sort((a, b) => a.dueDate!.getTime() - b.dueDate!.getTime());
    const overdue = due.filter((i) => i.status === "overdue");
    return (overdue[0] ?? due.find((i) => i.dueDate!.getTime() >= today)) ?? null;
  }, [timelineItems, today]);

  const lastSeen = patient.lastSeen ? new Date(patient.lastSeen).getTime() : null;

  const sparks = useMemo(() => {
    const series = groupByAnalyte(
      timelineItems.filter((i) => (i.kind === "lab" || i.kind === "vital") && i.value != null),
    );
    const priority = ["vital-bp", "lab-hba1c", "lab-egfr", "lab-ldl", "lab-bnp", "vital-weight"];
    return [...series.entries()]
      .filter(([, pts]) => pts.length >= 1)
      .sort((a, b) => {
        const pa = priority.indexOf(a[0]);
        const pb = priority.indexOf(b[0]);
        return (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb) || b[1].length - a[1].length;
      })
      .slice(0, 3);
  }, [timelineItems]);

  return (
    <aside className={styles.panel} aria-label="Patient summary">
      <div className={styles.head}>
        <div>
          <div className={styles.name}>{patient.name}</div>
          <div className={styles.sub}>
            {ageFromDob(patient.dob)} yrs · {patient.sex} · DOB{" "}
            {new Date(patient.dob).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
          </div>
        </div>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Hide summary">
          ⇥
        </button>
      </div>

      <div className={styles.metaRow}>
        <span>
          <b>Blood</b> {patient.bloodType ?? "—"}
        </span>
        <span>
          <b>Provider</b> {patient.primaryProvider ?? "—"}
        </span>
      </div>

      <div className={styles.body}>
        <div className={styles.kpis}>
          <div className={styles.kpi}>
            <span className={styles.kpiLabel}>Last seen</span>
            <span className={styles.kpiVal}>{lastSeen ? fmt(lastSeen) : "—"}</span>
          </div>
          <div className={nextDue?.status === "overdue" ? styles.kpiDanger : styles.kpi}>
            <span className={styles.kpiLabel}>{nextDue?.status === "overdue" ? "Overdue" : "Next due"}</span>
            <span className={styles.kpiVal}>
              {nextDue ? `${nextDue.label.replace(/\s*\(q\d+mo\)/, "")}` : "Nothing due"}
              {nextDue?.dueDate ? ` · ${fmt(nextDue.dueDate.getTime())}` : ""}
            </span>
          </div>
        </div>

        <Section label="Active problems" count={snap.problems.length}>
          {snap.problems.length === 0 ? (
            <div className={styles.none}>None recorded</div>
          ) : (
            snap.problems.map((p) => (
              <button key={p.id} className={styles.item} onClick={() => openEvent(p.id)}>
                <span className={styles.dot} style={{ background: laneColor.problem }} />
                {p.label}
              </button>
            ))
          )}
        </Section>

        <Section label="Current medications" count={snap.meds.length}>
          {snap.meds.length === 0 ? (
            <div className={styles.none}>None</div>
          ) : (
            snap.meds.map((m) => (
              <button key={m.id} className={styles.item} onClick={() => openEvent(m.id)}>
                <span className={styles.dot} style={{ background: laneColor.medication }} />
                {m.label}
              </button>
            ))
          )}
        </Section>

        {sparks.length > 0 && (
          <Section label="Key trends">
            <div className={styles.sparks}>
              {sparks.map(([key, pts]) => (
                <Sparkline
                  key={key}
                  pts={pts}
                  color={pts[0].kind === "vital" ? laneColor.vital : laneColor.lab}
                />
              ))}
            </div>
          </Section>
        )}
      </div>
    </aside>
  );
}

function Section({ label, count, children }: { label: string; count?: number; children: React.ReactNode }) {
  return (
    <div className={styles.section}>
      <div className={styles.sectionLabel}>
        {label}
        {count != null && <span className={styles.sectionCount}>{count}</span>}
      </div>
      {children}
    </div>
  );
}
