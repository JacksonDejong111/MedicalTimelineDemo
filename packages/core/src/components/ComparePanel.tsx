import { useEffect } from "react";
import type { Snapshot } from "../timeline/lanes";
import { diffSnapshots, type DiffItem } from "../timeline/queries";
import { v as tokens } from "../theme/vars";
import styles from "./SnapshotPanel.module.css";

const fmt = (ms: number) => new Date(ms).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

/**
 * Compare two pinned dates: what STARTED, STOPPED, and CHANGED between them — three grouped lists,
 * not a table (Feature 3). Esc closes.
 */
export function ComparePanel({ a, b, onClose }: { a: Snapshot; b: Snapshot; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const [early, late] = a.dateMs <= b.dateMs ? [a, b] : [b, a];
  const diff = diffSnapshots(early, late);
  const total = diff.added.length + diff.removed.length + diff.changed.length;

  return (
    <aside className={`${styles.panel} ${styles.open}`} role="dialog" aria-label="Compare dates">
      <div className={styles.header}>
        <div>
          <div className={styles.eyebrow}>Compare</div>
          <div className={styles.date}>
            {fmt(early.dateMs)} → {fmt(late.dateMs)}
          </div>
        </div>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close compare">
          ×
        </button>
      </div>
      <div className={styles.body}>
        <DiffGroup label="Started" items={diff.added} color={tokens.success} />
        <DiffGroup label="Stopped" items={diff.removed} color={tokens.danger} />
        <DiffGroup label="Changed" items={diff.changed} color={tokens.warn} />
        {total === 0 && <div className={styles.none}>No changes between these dates.</div>}
      </div>
    </aside>
  );
}

function DiffGroup({ label, items, color }: { label: string; items: DiffItem[]; color: string }) {
  if (items.length === 0) return null;
  return (
    <div className={styles.section}>
      <div className={styles.sectionLabel}>
        <span className={styles.swatch} style={{ background: color, borderRadius: "50%" }} />
        {label}
        <span className={styles.sectionCount}>{items.length}</span>
      </div>
      {items.map((it, i) => (
        <div key={i} className={styles.item}>
          <span className={styles.itemName}>{it.label}</span>
          {it.note && <span className={styles.itemMeta}>{it.note}</span>}
        </div>
      ))}
    </div>
  );
}
