import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./CommandPalette.module.css";

export interface Command {
  id: string;
  section: string;
  label: string;
  hint?: string;
  run: () => void;
}

/** ⌘/Ctrl-K command palette: fuzzy-filter, arrow to select, Enter to run, Esc to close. */
export function CommandPalette({ commands, onClose }: { commands: Command[]; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return commands;
    return commands.filter((c) => `${c.section} ${c.label}`.toLowerCase().includes(s));
  }, [q, commands]);

  useEffect(() => setSel(0), [q]);

  const run = (c: Command | undefined) => {
    if (!c) return;
    c.run();
    onClose();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSel((s) => Math.min(filtered.length - 1, s + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSel((s) => Math.max(0, s - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(filtered[sel]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  let idx = -1;
  let lastSection = "";
  return createPortal(
    <div className={styles.backdrop} onMouseDown={onClose}>
      <div className={styles.palette} onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label="Command palette">
        <input
          autoFocus
          className={styles.input}
          placeholder="Jump to a patient, year, lane, view, export…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onKey}
          aria-label="Command"
        />
        <div className={styles.list}>
          {filtered.length === 0 && <div className={styles.empty}>No matching commands</div>}
          {filtered.map((c) => {
            idx += 1;
            const i = idx;
            const showSection = c.section !== lastSection;
            lastSection = c.section;
            return (
              <div key={c.id}>
                {showSection && <div className={styles.section}>{c.section}</div>}
                <button
                  type="button"
                  className={i === sel ? styles.rowOn : styles.row}
                  onMouseEnter={() => setSel(i)}
                  onClick={() => run(c)}
                >
                  <span>{c.label}</span>
                  {c.hint && <span className={styles.hint}>{c.hint}</span>}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>,
    document.body,
  );
}
