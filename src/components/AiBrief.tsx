import { useEffect, useState } from "react";
import { useDashboard } from "../state/DashboardContext";
import { PROVIDERS, type BriefResult } from "../data/briefProvider";
import type { Severity } from "../data/aiBrief";
import styles from "./AiBrief.module.css";

const SEV_ICON: Record<Severity, string> = { warning: "⚠", caution: "▲", info: "●" };

/**
 * Specialty-aware AI brief. Two providers behind one card: "Rules" (deterministic) and
 * "AI (grounded)" — the LLM-on-a-leash, where the model only rewrites the narrative + adds
 * citation-verified soft suggestions on top of the deterministic safety flags.
 */
export function AiBrief() {
  const { patient, patientEvents, today, activeDepartment, openEvent, currentClinician, addNote } = useDashboard();
  const [providerId, setProviderId] = useState<"rules" | "ai">("rules");
  const [res, setRes] = useState<BriefResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [inserted, setInserted] = useState(false);

  useEffect(() => {
    if (!activeDepartment) {
      setRes(null);
      return;
    }
    const provider = PROVIDERS.find((p) => p.id === providerId)!;
    let cancelled = false;
    setLoading(true);
    setInserted(false);
    provider.run(patient, patientEvents, activeDepartment, today).then((r) => {
      if (!cancelled) {
        setRes(r);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [providerId, activeDepartment, patient, patientEvents, today]);

  if (!activeDepartment) return null;

  const brief = res?.brief;
  const trace = res?.trace;
  const isAi = providerId === "ai";

  const insert = () => {
    if (!brief) return;
    addNote({ date: new Date(today).toISOString().slice(0, 10), author: `${currentClinician.name} (AI-assisted)`, body: brief.noteText });
    setInserted(true);
  };

  return (
    <section className={styles.card} aria-label="AI brief">
      <div className={styles.head}>
        <span className={styles.badge}>✦ AI brief</span>
        <span className={styles.dept}>{brief?.label ?? ""}</span>
        <div className={styles.provToggle} role="group" aria-label="Analysis engine">
          {PROVIDERS.map((p) => (
            <button key={p.id} type="button" className={p.id === providerId ? styles.provBtnOn : styles.provBtn} aria-pressed={p.id === providerId} onClick={() => setProviderId(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
        <div className={styles.headRight}>
          {inserted ? (
            <span className={styles.inserted}>✓ Added to record</span>
          ) : (
            <button type="button" className={styles.insertBtn} onClick={insert} disabled={!brief}>
              Insert as note
            </button>
          )}
        </div>
      </div>

      {loading || !brief ? (
        <p className={styles.loading}>{isAi ? "Analyzing the record…" : "…"}</p>
      ) : brief.empty ? (
        <p className={styles.summary}>No {brief.label.toLowerCase()} activity on record for this patient.</p>
      ) : (
        <>
          <p className={styles.summary}>
            {isAi && <span className={styles.aiTag}>AI-generated</span>}
            {brief.summary}
          </p>

          {brief.chips.length > 0 && (
            <div className={styles.chips}>
              {brief.chips.map((c) => (
                <button key={c.label} type="button" className={c.abnormal ? styles.chipAbn : styles.chip} onClick={() => c.sourceId && openEvent(c.sourceId)} title="Show source">
                  <span className={styles.chipLabel}>{c.label}</span> {c.value}
                </button>
              ))}
            </div>
          )}

          {brief.flags.length > 0 && (
            <ul className={styles.flags}>
              {brief.flags.map((f) => (
                <li key={f.id} className={styles.flag}>
                  <span className={styles[f.severity]} aria-hidden>
                    {SEV_ICON[f.severity]}
                  </span>
                  <div className={styles.flagBody}>
                    <span className={styles.flagTitle}>
                      {f.title}
                      {f.origin === "ai" ? <span className={styles.tagAi}>AI · cited</span> : <span className={styles.tagRules}>verified</span>}
                    </span>
                    <span className={styles.flagDetail}>{f.detail}</span>
                  </div>
                  {f.sourceIds.length > 0 && (
                    <button type="button" className={styles.src} onClick={() => openEvent(f.sourceIds[0])}>
                      source ↗
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <div className={styles.foot}>
        {isAi && trace ? (
          <>
            <span className={styles.traceOk}>✦ grounded on {trace.factCount} record facts</span>
            {trace.dropped > 0 && <span className={styles.traceDrop}> · {trace.dropped} unsupported claim{trace.dropped > 1 ? "s" : ""} dropped by the citation check</span>}
            {" · model call stubbed (TODO: real API). "}
          </>
        ) : null}
        Advisory only — every point traces to this patient's record. Verify before acting.
      </div>
    </section>
  );
}
