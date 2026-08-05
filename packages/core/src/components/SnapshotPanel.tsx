import { useEffect } from "react";
import type * as React from "react";
import type { TimelineEvent } from "../timeline/model";
import type { Snapshot } from "../timeline/lanes";
import { laneColor } from "../theme/tokens";
import styles from "./SnapshotPanel.module.css";

/**
 * "What was going on for this patient on <date>?" — the question a clinician actually asks.
 * Opened by clicking empty canvas at a date; lists everything ACTIVE then (open problems, meds,
 * treatments) plus the most-recent lab per analyte as of that date. Esc closes.
 */
export function SnapshotPanel({
  open,
  snapshot,
  age,
  onClose,
  onOpen,
  onCompare,
}: {
  open: boolean;
  snapshot: Snapshot | null;
  age: number | null;
  onClose: () => void;
  onOpen: (e: TimelineEvent) => void;
  onCompare: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const dateLabel = snapshot
    ? new Date(snapshot.dateMs).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
    : "";
  const sinceYear = (e: TimelineEvent) => new Date(e.start.getTime()).getFullYear();

  return (
    <aside
      className={open ? `${styles.panel} ${styles.open}` : styles.panel}
      role="dialog"
      aria-modal="false"
      aria-label="Snapshot at date"
      aria-hidden={!open}
    >
      {snapshot && (
        <>
          <div className={styles.header}>
            <div>
              <div className={styles.eyebrow}>Snapshot at{age != null ? ` · age ${age}` : ""}</div>
              <div className={styles.date}>{dateLabel}</div>
            </div>
            <button type="button" className={styles.close} onClick={onClose} aria-label="Close snapshot">
              ×
            </button>
          </div>

          <div className={styles.body}>
            <Section label="Active problems" color={laneColor.problem}>
              {snapshot.problems.length === 0 ? (
                <div className={styles.none}>None active</div>
              ) : (
                snapshot.problems.map((p) => (
                  <button key={p.id} type="button" className={styles.item} onClick={() => onOpen(p)}>
                    <span className={styles.itemName}>{p.label}</span>
                    <span className={styles.itemMeta}>since {sinceYear(p)}</span>
                  </button>
                ))
              )}
            </Section>

            <Section label="Active medications" color={laneColor.medication}>
              {snapshot.meds.length === 0 ? (
                <div className={styles.none}>None active</div>
              ) : (
                snapshot.meds.map((m) => (
                  <button key={m.id} type="button" className={styles.item} onClick={() => onOpen(m)}>
                    <span className={styles.itemName}>{m.label}</span>
                    <span className={styles.itemMeta}>since {sinceYear(m)}</span>
                  </button>
                ))
              )}
            </Section>

            {snapshot.treatments.length > 0 && (
              <Section label="Active treatments" color={laneColor.treatment}>
                {snapshot.treatments.map((t) => (
                  <button key={t.id} type="button" className={styles.item} onClick={() => onOpen(t)}>
                    <span className={styles.itemName}>{t.label}</span>
                    <span className={styles.itemMeta}>since {sinceYear(t)}</span>
                  </button>
                ))}
              </Section>
            )}

            <Section label="Most recent labs" color={laneColor.lab}>
              {snapshot.labs.length === 0 ? (
                <div className={styles.none}>No prior labs</div>
              ) : (
                snapshot.labs.map((l) => (
                  <button key={l.id} type="button" className={styles.item} onClick={() => onOpen(l)}>
                    <span className={styles.itemName}>{l.label}</span>
                    <span className={`${styles.itemMeta} ${l.abnormal ? styles.abn : ""}`}>
                      {l.value}
                      {l.unit ? " " + l.unit : ""} · {sinceYear(l)}
                    </span>
                  </button>
                ))
              )}
            </Section>

            {snapshot.vitals.length > 0 && (
              <Section label="Recent vitals" color={laneColor.vital}>
                {snapshot.vitals.map((v) => (
                  <div key={v.id} className={styles.item}>
                    <span className={styles.itemName}>{v.label}</span>
                    <span className={`${styles.itemMeta} ${v.abnormal ? styles.abn : ""}`}>
                      {v.value}
                      {v.value2 != null ? "/" + v.value2 : ""}
                      {v.unit ? " " + v.unit : ""} · {sinceYear(v)}
                    </span>
                  </div>
                ))}
              </Section>
            )}

            <button type="button" className={styles.compareBtn} onClick={onCompare}>
              Compare to another date →
            </button>
          </div>
        </>
      )}
    </aside>
  );
}

function Section({ label, color, children }: { label: string; color: string; children: React.ReactNode }) {
  return (
    <div className={styles.section}>
      <div className={styles.sectionLabel}>
        <span className={styles.swatch} style={{ background: color }} />
        {label}
      </div>
      {children}
    </div>
  );
}
