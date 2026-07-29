import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useDashboard } from "../state/DashboardContext";
import { useMonitor } from "../state/MonitorContext";
import { useI18n } from "../i18n/i18n";
import type { EventCategory, MedicalEvent } from "../data/types";
import { categoryColor } from "../theme/tokens";
import { CategoryIcon } from "./CategoryIcon";
import { ViewToggle, type TimelineView } from "./ViewToggle";
import { v as tk } from "../theme/vars";
import { FocusDetail, type DoseSeg } from "./FocusDetail";
import { drugKey, drugName, doseOf } from "../timeline/adapt";
import styles from "./FocusTimeline.module.css";

/**
 * Recent Focus + Age Ruler — spend the pixels where the clinician looks. Two windowed DETAIL bands
 * (single events above, ongoing conditions/meds below) show a movable slice of the record (default:
 * the last 5 years) with every event labelled. BETWEEN them sits a faint whole-life "age ruler",
 * broken up by decade of age (above the line) and calendar year (below), carrying a draggable focus
 * window. Drag / resize the blue box (or click the ruler) to move the window — both bands re-render
 * to whatever slice you brush. Clicking any bar/dot opens the shared DetailPanel.
 */

const YEAR_MS = 365.25 * 24 * 3600 * 1000;
const fyOf = (d: Date): number =>
  d.getFullYear() + (d.getTime() - new Date(d.getFullYear(), 0, 1).getTime()) / YEAR_MS;
/** Inverse of fyOf — a fractional year back to a millisecond timestamp (for the as-of readout). */
const msFromFy = (fy: number): number => {
  const y = Math.floor(fy);
  return new Date(y, 0, 1).getTime() + (fy - y) * YEAR_MS;
};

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

const SPAN_CATS = new Set<EventCategory>(["diagnosis", "medication"]);

const DEFAULT_W = 1160; // fallback until the container is measured
// Age-ruler geometry. Its time axis is INSET to match FocusDetail's plot (left label gutter + right
// pad) so the ruler stacks cohesively BETWEEN the point band above and the span band below — one
// shared horizontal axis, like the reference ruler.
const R_PADL = 14; // = FocusDetail PADL
const R_LGUT = 86; // = FocusDetail LGUT (reserved for the row labels on the left)
const R_L = R_PADL + R_LGUT; // 100 — where the time axis starts (= FocusDetail X0)
const R_PADR = 16; // = FocusDetail PADR
const MH = 82; // ruler band height: age row (top) · faint line · year row (bottom)
const MBASE = 42; // the faint life-line
const WIN_Y = 20; // focus-window box: top…
const WIN_H = 42; // …and height (straddles the line + both tick zones, easy to grab)

const MIN_SPAN = 1;
const DEFAULT_SPAN = 5;
const FUTURE_YEARS = 5; // the chart extends this many years PAST today so scheduled / upcoming events are viewable
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

interface SpanItem {
  id: string;
  cat: EventCategory;
  t: string;
  s: number;
  e: number;
  ongoing: boolean;
  segments?: DoseSeg[];
}
interface PointItem {
  id: string;
  cat: EventCategory;
  t: string;
  y: number;
}
export function FocusTimeline({ view, onView }: { view: TimelineView; onView: (v: TimelineView) => void }) {
  const { patient, patientEvents, today, openEvent, selectedEventId, match, isFilterActive, editLog } = useDashboard();
  const { reportWindow, goLiveTick, highlightLabel } = useMonitor();
  const { t } = useI18n();
  // When any filter is active, REMOVE the non-matching events entirely (don't just dim them).
  const keep = (id: string) => !isFilterActive || match.matchIds.has(id);

  const model = useMemo(() => {
    const START = fyOf(new Date(patient.dob));
    const END = fyOf(new Date(today));
    const fy = (iso: string) => fyOf(new Date(iso));
    const parseNum = (d: string) => {
      const m = /[\d.]+/.exec(d);
      return m ? parseFloat(m[0]) : NaN;
    };
    // diagnoses → single bars
    const diagSpans: SpanItem[] = patientEvents
      .filter((e) => e.category === "diagnosis")
      .map((e) => ({ id: e.id, cat: e.category, t: e.title, s: fy(e.date), e: e.endDate ? fy(e.endDate) : END, ongoing: !e.endDate }))
      .sort((a, b) => a.s - b.s);
    // medications → ONE course per drug, split into dose-era segments (a dose change is NOT a stop),
    // then apply any live "Adjust dose" edits from the audit log as new segments.
    const byDrug = new Map<string, MedicalEvent[]>();
    for (const e of patientEvents.filter((x) => x.category === "medication")) {
      const k = drugKey(e.title);
      let a = byDrug.get(k);
      if (!a) byDrug.set(k, (a = []));
      a.push(e);
    }
    const medSpans: SpanItem[] = [];
    for (const group of byDrug.values()) {
      group.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      const segs: DoseSeg[] = group.map((e) => ({
        id: e.id,
        dose: doseOf(e.title) || e.title,
        s: fy(e.date),
        e: e.endDate ? fy(e.endDate) : END,
        ongoing: !e.endDate,
        change: null,
      }));
      const groupIds = new Set(group.map((e) => e.id));
      const doseEdits = editLog
        .filter((x) => x.action === "amend" && x.newDose && groupIds.has(x.eventId))
        .sort((a, b) => a.at - b.at);
      for (const ed of doseEdits) {
        const tYr = Math.min(fyOf(new Date(ed.at)), END - 0.001); // clamp just inside today's edge
        const cur = segs[segs.length - 1];
        if (cur && cur.ongoing && tYr > cur.s) {
          cur.e = tYr;
          cur.ongoing = false;
          segs.push({ id: ed.eventId, dose: ed.newDose!, s: tYr, e: END, ongoing: true, change: null });
        }
      }
      for (let i = 1; i < segs.length; i++) {
        const a = parseNum(segs[i - 1].dose);
        const b = parseNum(segs[i].dose);
        segs[i].change = !Number.isNaN(a) && !Number.isNaN(b) && b !== a ? (b > a ? "up" : "down") : null;
      }
      const first = segs[0];
      const last = segs[segs.length - 1];
      medSpans.push({
        id: last.id,
        cat: "medication",
        t: segs.length > 1 ? drugName(group[0].title) : group[0].title,
        s: first.s,
        e: last.e,
        ongoing: last.ongoing,
        segments: segs.length > 1 ? segs : undefined,
      });
    }
    medSpans.sort((a, b) => a.s - b.s);
    const spans: SpanItem[] = [...diagSpans, ...medSpans];
    const points: PointItem[] = patientEvents
      .filter((e) => !SPAN_CATS.has(e.category))
      .map((e) => ({ id: e.id, cat: e.category, t: e.title, y: fyOf(new Date(e.date)) }))
      .sort((a, b) => a.y - b.y);
    const allDots: PointItem[] = patientEvents
      .map((e) => ({ id: e.id, cat: e.category, t: e.title, y: fyOf(new Date(e.date)) }))
      .sort((a, b) => a.y - b.y);
    const cats = new Set<EventCategory>();
    patientEvents.forEach((e) => cats.add(e.category));
    return { START, END, spans, points, allDots, cats };
  }, [patient, patientEvents, today, editLog]);

  const { START, END, spans, points, allDots, cats } = model;
  // The ruler + window extend to HORIZON (5y past today) so upcoming events aren't clipped off the
  // chart. END stays "today" (ongoing spans end there; drives the live/replay readout). The default
  // window ends at the last event on record (which may be in the near future) rather than at today.
  const HORIZON = END + FUTURE_YEARS;
  const lastFy = allDots.length ? allDots[allDots.length - 1].y : END;
  const focusEnd = Math.min(HORIZON, Math.max(END, lastFy + 0.15));

  // Render the chart 1:1 with its container: measure the real pixel width so that hiding the summary
  // EXPANDS the timeline (more horizontal room, same text/bar sizes) instead of scaling the whole SVG.
  const wrapRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(DEFAULT_W);
  const MPLOT = W - R_L - R_PADR; // ruler time-axis width (matches FocusDetail's plot)
  // Measure the non-scrolling wrap (minus the inner panels' 8px+8px padding) so a vertical scrollbar
  // can't feed back into the width. The guard makes this safe to run on every render.
  const measureW = useCallback(() => {
    const el = wrapRef.current;
    if (!el) return;
    const w = Math.max(320, Math.round(el.clientWidth - 16));
    setW((prev) => (prev === w ? prev : w));
  }, []);
  // Re-measure after every render — catches React-driven layout changes (hiding the Summary panel,
  // filter reflows) that a ResizeObserver misses. The ResizeObserver then covers pure window resizes.
  useLayoutEffect(() => {
    measureW();
  });
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(measureW);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measureW]);

  // Only matching events reach the detail bands and ruler when a filter is on. A medication course
  // stays if ANY of its dose-era segments match.
  const spanKept = (s: SpanItem) =>
    !isFilterActive || (s.segments ? s.segments.some((g) => match.matchIds.has(g.id)) : match.matchIds.has(s.id));
  const visSpans = spans.filter(spanKept);
  const visPoints = isFilterActive ? points.filter((p) => keep(p.id)) : points;
  const visDots = isFilterActive ? allDots.filter((d) => keep(d.id)) : allDots;

  const [win, setWin] = useState(() => ({ s: Math.max(START, focusEnd - DEFAULT_SPAN), e: focusEnd }));
  // Reset the window to "recent" whenever the patient changes OR the readout asks to return to live.
  useEffect(() => {
    setWin({ s: Math.max(START, focusEnd - DEFAULT_SPAN), e: focusEnd });
  }, [patient.id, START, focusEnd, goLiveTick]);

  // Report the window's right edge to the monitor readout so it can time-travel the vitals.
  useEffect(() => {
    reportWindow(msFromFy(win.e), win.e >= END - 0.05);
  }, [win.e, END, reportWindow]);

  const miniRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ mode: "move" | "l" | "r"; startYr: number; w0: { s: number; e: number } } | null>(null);

  // whole-life year at a client X on the age ruler
  const yearAt = (clientX: number): number => {
    const el = miniRef.current;
    if (!el) return win.s;
    const r = el.getBoundingClientRect();
    const svgX = ((clientX - r.left) / r.width) * W;
    return START + ((svgX - R_L) / MPLOT) * (HORIZON - START);
  };
  const onDown = (mode: "move" | "l" | "r" | "jump") => (e: React.PointerEvent) => {
    e.preventDefault(); // stop the browser starting a text selection under the drag
    e.stopPropagation();
    document.body.style.userSelect = "none"; // …and none anywhere else while dragging
    miniRef.current?.setPointerCapture?.(e.pointerId);
    const yr = yearAt(e.clientX);
    if (mode === "jump") {
      const span = win.e - win.s;
      let s = clamp(yr - span / 2, START, HORIZON - span);
      const w0 = { s, e: s + span };
      setWin(w0);
      drag.current = { mode: "move", startYr: yr, w0 };
      return;
    }
    drag.current = { mode, startYr: yr, w0: { ...win } };
  };
  const onMoveMini = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const yr = yearAt(e.clientX);
    if (d.mode === "move") {
      const span = d.w0.e - d.w0.s;
      let s = clamp(d.w0.s + (yr - d.startYr), START, HORIZON - span);
      setWin({ s, e: s + span });
    } else if (d.mode === "l") {
      setWin({ s: clamp(yr, START, d.w0.e - MIN_SPAN), e: d.w0.e });
    } else {
      setWin({ s: d.w0.s, e: clamp(yr, d.w0.s + MIN_SPAN, HORIZON) });
    }
  };
  const onUpMini = (e: React.PointerEvent) => {
    drag.current = null;
    document.body.style.userSelect = ""; // restore normal text selection
    try {
      miniRef.current?.releasePointerCapture?.(e.pointerId);
    } catch {
      /* no-op */
    }
  };

  // ── ZOOM: the focus box IS the zoom lens — growing it shows more of the life (zoom OUT), shrinking
  // it shows less (zoom IN). Both the edge handles and the wheel change its width; the detail bands
  // re-scale to whatever span it covers. Wheel zoom pivots on the year under the pointer.
  const zoomAt = useCallback(
    (clientX: number, factor: number) => {
      const el = miniRef.current;
      setWin((w) => {
        const span = w.e - w.s;
        const life = HORIZON - START || 1;
        const newSpan = clamp(span * factor, MIN_SPAN, life);
        if (Math.abs(newSpan - span) < 1e-4) return w;
        let pivot = (w.s + w.e) / 2;
        if (el) {
          const r = el.getBoundingClientRect();
          const svgX = ((clientX - r.left) / r.width) * W;
          pivot = clamp(START + ((svgX - R_L) / MPLOT) * (HORIZON - START), w.s, w.e);
        }
        const frac = span > 0 ? (pivot - w.s) / span : 0.5;
        const s = clamp(pivot - frac * newSpan, START, HORIZON - newSpan);
        return { s, e: s + newSpan };
      });
    },
    [START, HORIZON, W, MPLOT],
  );
  // Wheel over the ruler = zoom (native + non-passive so we can stop the page from scrolling).
  // Scroll down/away → zoom out (wider window); scroll up/toward → zoom in.
  useEffect(() => {
    const el = miniRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; // let trackpad h-scroll through
      e.preventDefault();
      zoomAt(e.clientX, e.deltaY > 0 ? 1.18 : 1 / 1.18);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const mX = (y: number) => R_L + ((y - START) / (HORIZON - START || 1)) * MPLOT;
  // Dual ruler ticks: a mark every DECADE OF AGE (0,10,20,…) carrying both the age (above the line)
  // and the calendar year it fell in (below). Ticks run to the CURRENT age (END); the line continues
  // past the last tick into the future runway (up to HORIZON).
  const birthYear = new Date(patient.dob).getFullYear();
  const curAge = Math.max(0, Math.floor(END - START));
  const ageTicks: { age: number; year: number; x: number }[] = [];
  for (let a = 0; a <= curAge; a += 10) ageTicks.push({ age: a, year: birthYear + a, x: mX(START + a) });

  const wx0 = mX(win.s);
  const wx1 = mX(win.e);

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <div className={styles.head}>
        <div className={styles.headText}>
          <div className={styles.title}>
            {t("Timeline")} <span className={styles.concept}>{t("Recent focus + age ruler")}</span>
            <ViewToggle view={view} onChange={onView} />
          </div>
          <div className={styles.sub}>
            {t("{years} years in view ({from}–{to}) · scroll to zoom", {
              years: (win.e - win.s).toFixed(1),
              from: Math.round(win.s),
              to: Math.round(win.e),
            })}
          </div>
        </div>
        <div className={styles.legend}>
          {[...cats].map((c) => (
            <span key={c} className={styles.legendItem}>
              <CategoryIcon cat={c} size={14} color={categoryColor[c]} className={styles.legendIcon} />
              {t(CAT_LABEL[c])}
            </span>
          ))}
        </div>
      </div>

      {/* POINT events (single moments) — the band ABOVE the ruler */}
      <div className={styles.bandScroll}>
        <FocusDetail
          key={`pts-${patient.id}`}
          bare
          width={W}
          spans={[]}
          points={visPoints}
          win={win}
          todayYr={END}
          openEvent={openEvent}
          selectedEventId={selectedEventId}
          highlightLabel={highlightLabel}
        />
      </div>

      {/* TIME-BASED events (conditions + medication courses) — the band below the point band */}
      <div className={styles.bandScroll}>
        <FocusDetail
          key={`spn-${patient.id}`}
          bare
          width={W}
          spans={visSpans}
          points={[]}
          win={win}
          todayYr={END}
          openEvent={openEvent}
          selectedEventId={selectedEventId}
          highlightLabel={highlightLabel}
        />
      </div>

      {/* THE AGE RULER — the whole life on one faint line (age above / year below), carrying the
          draggable focus window. Pinned at the BOTTOM, below both event bands. */}
      <div className={styles.rulerBand}>
        <svg
          ref={miniRef}
          viewBox={`0 0 ${W} ${MH}`}
          width="100%"
          preserveAspectRatio="xMidYMid meet"
          className={styles.miniSvg}
          onPointerMove={onMoveMini}
          onPointerUp={onUpMini}
          onPointerCancel={onUpMini}
        >
          {/* left-gutter row labels, aligned with the detail bands' lane labels */}
          <text x={R_PADL} y={MBASE - 5} className={styles.rulerRowLabel}>
            {t("Age")}
          </text>
          <text x={R_PADL} y={MBASE + 13} className={styles.rulerRowLabel}>
            {t("Year")}
          </text>

          {/* focus-window FILL first (behind the ticks) so the ruler reads clearly through it */}
          <rect className={styles.winFill} x={wx0} y={WIN_Y} width={Math.max(6, wx1 - wx0)} height={WIN_H} rx={4} pointerEvents="none" />

          {/* the faint life-line + a click-anywhere track to jump the window */}
          <line x1={R_L} x2={R_L + MPLOT} y1={MBASE} y2={MBASE} className={styles.rulerLine} shapeRendering="crispEdges" />
          <rect x={R_L} y={WIN_Y} width={MPLOT} height={WIN_H} fill="transparent" className={styles.track} onPointerDown={onDown("jump")} />

          {/* decade ticks: age above the line, calendar year below */}
          {ageTicks.map((tick) => (
            <g key={`age-${tick.age}`} pointerEvents="none">
              <line x1={tick.x} x2={tick.x} y1={MBASE - 6} y2={MBASE + 6} className={styles.rulerTick} shapeRendering="crispEdges" />
              <text x={tick.x} y={MBASE - 11} textAnchor="middle" className={styles.rulerAge}>
                {tick.age}
              </text>
              <text x={tick.x} y={MBASE + 19} textAnchor="middle" className={styles.rulerYear}>
                {tick.year}
              </text>
            </g>
          ))}
          {/* every event as a faint dot on the line */}
          {visDots.map((d) => (
            <circle key={d.id} cx={mX(d.y)} cy={MBASE} r={2.5} fill={categoryColor[d.cat]} opacity={0.68} pointerEvents="none" />
          ))}

          {/* ---- draggable focus window: outline + grips drawn ON TOP of the ruler ---- */}
          <rect className={styles.winBox} x={wx0} y={WIN_Y} width={Math.max(6, wx1 - wx0)} height={WIN_H} rx={4} onPointerDown={onDown("move")} />
          {[-3, 0, 3].map((o) => (
            <line key={o} x1={(wx0 + wx1) / 2 + o} x2={(wx0 + wx1) / 2 + o} y1={MBASE - 6} y2={MBASE + 6} stroke={tk.primary} strokeWidth={1} opacity={0.5} pointerEvents="none" />
          ))}
          {/* resize handles — wide, tall hit zones biased OUTWARD (so they don't eat the move area even
              when the box is tiny) + a clear grip bar on each edge that overhangs the box top/bottom */}
          <g className={styles.resize} onPointerDown={onDown("l")}>
            <rect className={styles.resizeHit} x={wx0 - 12} y={WIN_Y - 6} width={18} height={WIN_H + 12} />
            <rect className={styles.grip} x={wx0 - 2.5} y={WIN_Y - 4} width={5} height={WIN_H + 8} rx={2.5} />
            <line className={styles.gripNotch} x1={wx0} x2={wx0} y1={MBASE - 5} y2={MBASE + 5} />
          </g>
          <g className={styles.resize} onPointerDown={onDown("r")}>
            <rect className={styles.resizeHit} x={wx1 - 6} y={WIN_Y - 6} width={18} height={WIN_H + 12} />
            <rect className={styles.grip} x={wx1 - 2.5} y={WIN_Y - 4} width={5} height={WIN_H + 8} rx={2.5} />
            <line className={styles.gripNotch} x1={wx1} x2={wx1} y1={MBASE - 5} y2={MBASE + 5} />
          </g>

        </svg>
      </div>

    </div>
  );
}
