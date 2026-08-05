import { useMemo, type CSSProperties } from "react";
import { useDashboard } from "../state/DashboardContext";
import { useMonitor } from "../state/MonitorContext";
import { useI18n } from "../i18n/i18n";
import { ageFromDob } from "../data/derive";
import { groupByAnalyte, snapshotAt } from "../timeline/lanes";
import type { TimelineEvent } from "../timeline/model";
import { vitalColor } from "../theme/tokens";
import { Button } from "@astryxdesign/core/Button";
import styles from "./Masthead.module.css";

/**
 * The instrument masthead — the signature of the "clinical monitor" identity, and the live readout
 * for four interactions: it re-acquires (entrance) on patient switch, shows an ambient ECG baseline,
 * TIME-TRAVELS its vitals to the focus window's date (via MonitorContext), and CROSS-HIGHLIGHTS the
 * timeline when you hover a vital channel.
 */

// which monitor channel hue each analyte reads as (meaning-bearing, not decorative)
const VITAL_HUE: Record<string, keyof typeof vitalColor> = {
  "vital-bp": "abp",
  "lab-hba1c": "ecg",
  "lab-egfr": "spo2",
  "lab-ldl": "resp",
  "lab-bnp": "mag",
  "vital-weight": "resp",
};

// a repeating ECG waveform for the ambient baseline (two identical 4-beat screens → seamless scroll)
const ECG_D = (() => {
  const beat = (x: number) =>
    `L${x + 20},20 L${x + 24},18 L${x + 28},20 L${x + 31},20 L${x + 33},23 L${x + 35},6 L${x + 38},27 L${x + 40},20 L${x + 46},20 L${x + 50},15 L${x + 54},20 L${x + 60},20`;
  let d = "M0,20";
  for (let i = 0; i < 8; i++) d += " " + beat(i * 60);
  return d;
})();

const fmtAsOf = (ms: number, lang: string) => new Date(ms).toLocaleDateString(lang === "es" ? "es-ES" : "en-US", { month: "short", year: "numeric" });

/** Latest point in a series with a value, on or before `ms`. */
function asOf(pts: TimelineEvent[], ms: number): TimelineEvent | null {
  let best: TimelineEvent | null = null;
  for (const p of pts) {
    if (p.value == null) continue;
    if (p.start.getTime() <= ms && (!best || p.start.getTime() > best.start.getTime())) best = p;
  }
  return best;
}

/** A tiny monitor trace for one analyte series (already filtered to the as-of window). */
function Trace({ pts, color }: { pts: TimelineEvent[]; color: string }) {
  const vals = pts.filter((p) => p.value != null).slice(-14);
  const W = 60;
  const H = 15;
  if (vals.length < 2) return <svg width={W} height={H} className={styles.trace} aria-hidden />;
  const nums = vals.map((p) => p.value!);
  const lo = Math.min(...nums);
  const hi = Math.max(...nums);
  const span = hi - lo || 1;
  const x = (i: number) => (i / (vals.length - 1)) * (W - 2) + 1;
  const y = (val: number) => H - 2 - ((val - lo) / span) * (H - 4);
  const line = vals.map((p, i) => `${x(i)},${y(p.value!)}`).join(" ");
  return (
    <svg width={W} height={H} className={styles.trace} aria-hidden>
      <polyline points={line} fill="none" stroke={color} strokeWidth={1.3} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(vals.length - 1)} cy={y(vals[vals.length - 1].value!)} r={1.7} fill={color} />
    </svg>
  );
}

interface Props {
  summaryOpen: boolean;
  sidebarOpen: boolean;
  onToggleSummary: () => void;
  onToggleSidebar: () => void;
}

export function Masthead({ summaryOpen, sidebarOpen, onToggleSummary, onToggleSidebar }: Props) {
  const { patient, timelineItems, today, openEvent } = useDashboard();
  const { asOfMs, isLive, goLive, setHighlightLabel } = useMonitor();
  const { lang, setLang, t } = useI18n();

  const effMs = isLive ? today : asOfMs; // the date the readout reflects

  const snap = useMemo(() => snapshotAt(timelineItems, effMs, today), [timelineItems, effMs, today]);
  const overdue = useMemo(() => timelineItems.filter((i) => i.status === "overdue"), [timelineItems]);
  // stable set of vital channels (chosen from the whole record); values are read as-of at render
  const channels = useMemo(() => {
    const series = groupByAnalyte(timelineItems.filter((i) => (i.kind === "lab" || i.kind === "vital") && i.value != null));
    const priority = ["vital-bp", "lab-hba1c", "lab-egfr", "lab-ldl", "lab-bnp", "vital-weight"];
    const rank = (k: string) => (priority.indexOf(k) === -1 ? 99 : priority.indexOf(k));
    return [...series.entries()]
      .filter(([, pts]) => pts.some((p) => p.value != null))
      .sort((a, b) => rank(a[0]) - rank(b[0]) || b[1].length - a[1].length)
      .slice(0, 3)
      .map(([key, pts]) => ({ key, pts, label: (pts[pts.length - 1] ?? pts[0]).label }));
  }, [timelineItems]);

  const lead = patient.conditions?.[0] ?? snap.problems[0]?.label;
  const sex = patient.sex === "female" ? "F" : patient.sex === "male" ? "M" : String(patient.sex).charAt(0).toUpperCase();

  // Header controls sit on the masthead band. On a branded (dark) masthead they read as translucent
  // light chips; the `--masthead-chip-*` fallbacks reproduce the app's own inset-chip look so the
  // unbranded base is visually unchanged.
  const chipStyle: CSSProperties = {
    background: "var(--masthead-chip-bg, var(--inset))",
    border: "1px solid var(--masthead-chip-border, var(--border-strong))",
    color: "var(--masthead-chip-ink, var(--text-muted))",
  };
  const ghostStyle: CSSProperties = { color: "var(--masthead-ink, var(--text-muted))" };

  return (
    <header className={styles.masthead}>
      {/* ambient ECG baseline (decorative, behind the readout) */}
      <svg className={styles.ecg} viewBox="0 0 480 40" preserveAspectRatio="none" aria-hidden>
        <path d={ECG_D} fill="none" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      </svg>

      <div className={styles.top}>
        <Button label={sidebarOpen ? "Collapse patient list" : "Expand patient list"} variant="ghost" size="sm" onClick={onToggleSidebar} style={ghostStyle}>
          {sidebarOpen ? "«" : "»"}
        </Button>
        <span className={styles.channel}>
          {isLive ? (
            <>
              <span className={styles.live} aria-hidden /> {t("LIVE · CASE MONITOR")}
              <span className={styles.rec}>{t("REC {year}", { year: new Date(today).getFullYear() })}</span>
            </>
          ) : (
            <>
              <span className={styles.replayDot} aria-hidden /> {t("REPLAY · AS OF {date}", { date: fmtAsOf(asOfMs, lang) })}
            </>
          )}
        </span>
        <div className={styles.controls}>
          <Button label="Language / Idioma" variant="secondary" size="sm" onClick={() => setLang(lang === "es" ? "en" : "es")} style={chipStyle}>
            {lang === "es" ? "ES" : "EN"}
          </Button>
          <Button
            label={t("Summary")}
            variant={summaryOpen ? "primary" : "secondary"}
            size="sm"
            onClick={onToggleSummary}
            style={
              summaryOpen
                ? {
                    background: "var(--masthead-accent, var(--primary))",
                    border: "1px solid var(--masthead-accent, var(--primary))",
                    color: "var(--masthead-on-accent, var(--on-primary))",
                  }
                : chipStyle
            }
          />
        </div>
      </div>

      <div className={styles.readout} key={patient.id}>
        <div className={styles.identity}>
          <h1 className={styles.name}>{patient.name}</h1>
          <div className={styles.idsub}>
            {ageFromDob(patient.dob)} · {sex} · {lead ?? t("No active problems")}
          </div>
        </div>

        <div className={styles.tiles}>
          <button className={styles.tile} type="button" onClick={() => snap.problems[0] && openEvent(snap.problems[0].id)} title={t("Active problems")}>
            <span className={styles.tLabel}>{t("ACTIVE")}</span>
            <span className={styles.tNum}>{snap.problems.length}</span>
          </button>
          <button className={styles.tile} type="button" onClick={() => snap.meds[0] && openEvent(snap.meds[0].id)} title={t("Current medications")}>
            <span className={styles.tLabel}>{t("MEDS")}</span>
            <span className={styles.tNum}>{snap.meds.length}</span>
          </button>
          {isLive ? (
            <button className={overdue.length ? styles.tileAlarm : styles.tile} type="button" onClick={() => overdue[0] && openEvent(overdue[0].id)} title={t("Overdue")}>
              <span className={styles.tLabel}>{overdue.length ? t("⚠ OVERDUE") : t("OVERDUE")}</span>
              <span className={styles.tNum}>{overdue.length}</span>
            </button>
          ) : (
            <button className={styles.tileLive} type="button" onClick={goLive} title={t("LIVE")}>
              <span className={styles.tLabel}>{t("⟲ REPLAY")}</span>
              <span className={styles.tLiveNum}>{t("LIVE")}</span>
            </button>
          )}

          <span className={styles.sep} aria-hidden />

          {channels.map((ch) => {
            const last = asOf(ch.pts, effMs);
            const hue = vitalColor[VITAL_HUE[ch.key] ?? "ecg"];
            const tpts = ch.pts.filter((p) => p.start.getTime() <= effMs);
            return (
              <button
                key={ch.key}
                className={styles.vtile}
                type="button"
                onClick={() => last && openEvent(last.id)}
                onMouseEnter={() => setHighlightLabel(ch.label)}
                onMouseLeave={() => setHighlightLabel(null)}
                style={{ "--hue": hue } as CSSProperties}
                title={`${ch.label} — hover to locate on the timeline`}
              >
                <span className={styles.tLabel}>{ch.label}</span>
                <span className={styles.vRow}>
                  {last ? (
                    <span className={last.abnormal ? styles.vNumAbn : styles.vNum}>
                      {last.value}
                      {last.value2 != null ? "/" + last.value2 : ""}
                    </span>
                  ) : (
                    <span className={styles.vNum}>—</span>
                  )}
                  {last?.unit && <span className={styles.vUnit}>{last.unit}</span>}
                </span>
                <Trace pts={tpts} color={hue} />
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
