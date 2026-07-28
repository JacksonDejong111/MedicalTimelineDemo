import { useEffect, useRef, useState } from "react";
import { useDashboard } from "../state/DashboardContext";
import { useI18n } from "../i18n/i18n";
import { CATEGORY_META } from "../data/categories";
import { BODY_REGION_LABEL } from "../data/bodyRegions";
import { editPolicy, ACTION_LABEL, type EditAction } from "../data/editPolicy";
import type { Attachment } from "../data/types";
import styles from "./DetailPanel.module.css";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const filenameFor = (a: Attachment) => `${slug(a.label)}.${a.type === "image" ? "jpg" : "pdf"}`;
const fmtTime = (ms: number) =>
  new Date(ms).toLocaleString("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

interface ActionDef {
  kind: EditAction;
  btn: string;
  field: string;
  placeholder: string;
  danger?: boolean;
}

/** Slides in from the right on event click. Esc closes. Also the doctor's edit surface (mockup). */
export function DetailPanel() {
  const { selectedEvent, closeEvent, editLog, logEdit, currentClinician } = useDashboard();
  const { t: tr } = useI18n(); // `tr` — the local `t` in save() is the trimmed text
  const closeRef = useRef<HTMLButtonElement>(null);

  const lastRef = useRef(selectedEvent);
  if (selectedEvent) lastRef.current = selectedEvent;
  const ev = selectedEvent ?? lastRef.current;
  const open = selectedEvent !== null;
  const [doc, setDoc] = useState<Attachment | null>(null);
  const [form, setForm] = useState<ActionDef | null>(null);
  const [text, setText] = useState("");

  // reset the open edit form whenever the selected event changes
  useEffect(() => {
    setForm(null);
    setText("");
  }, [selectedEvent?.id]);

  useEffect(() => {
    if (!open) return;
    // preventScroll: the panel is still off-screen (translateX(100%)) when this runs — a normal focus
    // would scroll it into view and shove the whole page left, then rubber-band as the slide finishes.
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (form) setForm(null);
        else closeEvent();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closeEvent, form]);

  const meta = ev ? CATEGORY_META[ev.category] : null;
  const caps = ev ? editPolicy(ev) : null;
  const history = ev ? editLog.filter((x) => x.eventId === ev.id) : [];
  const flagged = history.some((h) => h.action === "flag-error");
  const resolved = history.some((h) => h.action === "resolve");
  const discontinued = history.some((h) => h.action === "discontinue");
  const date = ev
    ? new Date(ev.date).toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric" })
    : "";

  const actions: ActionDef[] = [];
  if (caps?.canAnnotate) actions.push({ kind: "annotate", btn: "Add annotation", field: "Annotation", placeholder: "Clinical annotation…" });
  if (caps?.canAmend)
    actions.push(
      ev?.category === "medication"
        ? { kind: "amend", btn: "Adjust dose", field: "New dose", placeholder: "e.g. 20mg once daily" }
        : { kind: "amend", btn: "Amend entry", field: "Corrected wording", placeholder: "Amended text…" },
    );
  if (caps?.canDiscontinue) actions.push({ kind: "discontinue", btn: "Discontinue", field: "Reason for stopping", placeholder: "e.g. switched to alternative" });
  if (caps?.canResolve) actions.push({ kind: "resolve", btn: "Mark resolved", field: "Reason / note", placeholder: "e.g. resolved after treatment" });
  if (caps?.canFlagError) actions.push({ kind: "flag-error", btn: "Flag entered-in-error", field: "Reason (required)", placeholder: "Why is this being retracted?", danger: true });

  const save = () => {
    if (!ev || !form) return;
    const t = text.trim();
    if (!t) return;
    if (form.kind === "annotate") logEdit(ev, "annotate", t);
    else if (form.kind === "amend")
      logEdit(
        ev,
        "amend",
        `${ev.category === "medication" ? "Dose adjusted" : "Amended"} → “${t}”`,
        undefined,
        ev.category === "medication" ? t : undefined,
      );
    else if (form.kind === "discontinue") logEdit(ev, "discontinue", "Discontinued the order", t);
    else if (form.kind === "resolve") logEdit(ev, "resolve", "Marked resolved", t);
    else if (form.kind === "flag-error") logEdit(ev, "flag-error", "Flagged: entered in error", t);
    setForm(null);
    setText("");
  };

  return (
    <aside
      className={open ? `${styles.panel} ${styles.open}` : styles.panel}
      role="dialog"
      aria-modal="false"
      aria-label={ev ? `Event details: ${ev.title}` : "Event details"}
      aria-hidden={!open}
    >
      {ev && meta && caps && (
        <>
          <div className={styles.header}>
            <span className={styles.catChip} style={{ background: meta.color }}>
              {meta.label}
            </span>
            {flagged ? (
              <span className={styles.statusDanger}>{tr("Entered in error")}</span>
            ) : resolved ? (
              <span className={styles.statusBadge}>{tr("Resolved")}</span>
            ) : discontinued ? (
              <span className={styles.statusBadge}>{tr("Discontinued")}</span>
            ) : null}
            <button
              ref={closeRef}
              type="button"
              className={styles.close}
              onClick={closeEvent}
              aria-label="Close details"
              tabIndex={open ? 0 : -1}
            >
              ×
            </button>
          </div>

          <div className={styles.body}>
            <div>
              <h2 className={flagged ? `${styles.title} ${styles.titleErr}` : styles.title}>{ev.title}</h2>
              <div className={styles.date}>{date}</div>
            </div>

            <p className={styles.summary}>{ev.summary}</p>

            {ev.values && ev.values.length > 0 && (
              <div className={styles.section}>
                <div className={styles.sectionLabel}>
                  {tr("Results")}
                  {caps.valueSource && <span className={styles.roTag}>🔒 {tr("read-only")} · {caps.valueSource}</span>}
                </div>
                <table className={styles.values}>
                  <tbody>
                    {ev.values.map((v) => (
                      <tr key={v.label}>
                        <th scope="row">{v.label}</th>
                        <td className={styles.valNum}>{v.value}</td>
                        <td className={styles.ref}>{v.refRange ? `ref ${v.refRange}` : ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {ev.attachments && ev.attachments.length > 0 && (
              <div className={styles.section}>
                <div className={styles.sectionLabel}>{tr("Documents")}</div>
                {ev.attachments.map((a) => (
                  <button key={a.id} type="button" className={styles.docItem} onClick={() => setDoc(a)}>
                    <span className={styles.docTag}>{a.type === "image" ? "IMG" : a.type === "summary" ? "SUM" : "RPT"}</span>
                    <span className={styles.docLabel}>{a.label}</span>
                    <span className={styles.docOpen}>open ↗</span>
                  </button>
                ))}
              </div>
            )}

            <dl className={styles.meta}>
              {ev.bodyRegion && (
                <div className={styles.metaRow}>
                  <dt>{tr("Body region")}</dt>
                  <dd>{tr(BODY_REGION_LABEL[ev.bodyRegion])}</dd>
                </div>
              )}
              {ev.provider && (
                <div className={styles.metaRow}>
                  <dt>{tr("Provider")}</dt>
                  <dd>{ev.provider}</dd>
                </div>
              )}
              {ev.location && (
                <div className={styles.metaRow}>
                  <dt>{tr("Location")}</dt>
                  <dd>{ev.location}</dd>
                </div>
              )}
            </dl>

            {ev.notes && (
              <div className={styles.section}>
                <div className={styles.sectionLabel}>{tr("Notes")}</div>
                <p className={styles.notes}>{ev.notes}</p>
              </div>
            )}

            {/* ── Clinician edit surface (mockup, audited) ── */}
            <div className={styles.section}>
              <div className={styles.sectionLabel}>{tr("Record actions")}</div>
              <div className={styles.editBanner}>{caps.note}</div>
              <div className={styles.actingAs}>
                Acting as <strong>{currentClinician.name}</strong> · {currentClinician.role} — every action is logged.
              </div>

              {form ? (
                <div className={styles.actionForm}>
                  <label className={styles.actionField}>{form.field}</label>
                  <textarea
                    className={styles.actionInput}
                    value={text}
                    autoFocus
                    placeholder={form.placeholder}
                    onChange={(e) => setText(e.target.value)}
                  />
                  <div className={styles.actionFormBtns}>
                    <button type="button" className={styles.actionCancel} onClick={() => setForm(null)}>
                      {tr("Cancel")}
                    </button>
                    <button
                      type="button"
                      className={form.danger ? styles.actionSaveDanger : styles.actionSave}
                      disabled={!text.trim()}
                      onClick={save}
                    >
                      {form.kind === "annotate" ? tr("Save annotation") : form.kind === "amend" ? tr("Save amendment") : tr("Confirm · {btn}", { btn: tr(form.btn) })}
                    </button>
                  </div>
                </div>
              ) : (
                <div className={styles.actionRow}>
                  {actions.map((a) => (
                    <button
                      key={a.kind}
                      type="button"
                      className={a.danger ? styles.actionBtnDanger : styles.actionBtn}
                      onClick={() => {
                        setForm(a);
                        setText("");
                      }}
                    >
                      {tr(a.btn)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {history.length > 0 && (
              <div className={styles.section}>
                <div className={styles.sectionLabel}>{tr("Edit history · audit trail")}</div>
                <ul className={styles.history}>
                  {history.map((h) => (
                    <li key={h.id} className={h.action === "flag-error" ? `${styles.histItem} ${styles.histErr}` : styles.histItem}>
                      <div className={styles.histTop}>
                        <span className={styles.histAction}>{ACTION_LABEL[h.action]}</span>
                        <span className={styles.histWhen}>{fmtTime(h.at)}</span>
                      </div>
                      {h.action === "annotate" ? (
                        <div className={styles.histText}>“{h.detail}”</div>
                      ) : (
                        <div className={styles.histText}>{h.detail}</div>
                      )}
                      {h.reason && <div className={styles.histReason}>Reason: {h.reason}</div>}
                      <div className={styles.histBy}>
                        {h.by} · {h.byRole}
                      </div>
                    </li>
                  ))}
                </ul>
                <div className={styles.auditNote}>Corrections are appended — nothing is deleted. (Mockup — a real record persists this server-side.)</div>
              </div>
            )}
          </div>

          {doc && (
            <div className={styles.docViewer} role="dialog" aria-label={`Document: ${doc.label}`}>
              <div className={styles.docViewerHead}>
                <span className={styles.docViewerTitle}>{doc.label}</span>
                <button type="button" onClick={() => setDoc(null)} aria-label="Close document">
                  ×
                </button>
              </div>
              <div className={styles.docViewerBody}>
                <div className={styles.docPage}>
                  <div className={styles.docFile}>{filenameFor(doc)}</div>
                  <div className={styles.docKind}>{doc.type} · placeholder viewer</div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </aside>
  );
}
