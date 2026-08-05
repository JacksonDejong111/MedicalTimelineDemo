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
import { uAt, type ScaleSeg } from "../timeline/compress";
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

const MIN_SPAN = 0.08; // tightest zoom (~1 month) — lets the axis break down into weeks
const MAX_SPAN = 40; // widest the auto-fit default window opens (keeps a life-long record readable)
const AXIS_H = 18; // height of the labelled time-axis header above the detail bands
const FUTURE_YEARS = 5; // the chart extends this many years PAST today so scheduled / upcoming events are viewable
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
// Gentle, delta-proportional zoom per wheel event (>1 zooms OUT). Capped so a big mouse notch doesn't
// jump, and small enough that trackpad scrolls zoom smoothly rather than snapping. (Was a flat ×1.18.)
const ZOOM_FACTOR = (deltaY: number): number => Math.exp(clamp(deltaY, -60, 60) * 0.0011);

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
  date: string; // ISO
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
    // A dose-era bar only makes sense for a CONTINUOUS course. Real prescriptions of the same drug are
    // usually discrete scripts weeks/months apart — stitching them into one segmented bar produced
    // bogus "dose change" arrows. So split each drug's events into contiguous RUNS (a new script that
    // starts more than RUN_GAP after the last one ended is its own course/bar); segment only WITHIN a run.
    const RUN_GAP = 0.12; // years (~44 days)
    for (const group of byDrug.values()) {
      group.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      const runs: MedicalEvent[][] = [];
      let curEnd = -Infinity;
      for (const e of group) {
        const s = fy(e.date);
        const en = e.endDate ? fy(e.endDate) : END;
        if (runs.length && s <= curEnd + RUN_GAP) {
          runs[runs.length - 1].push(e);
          curEnd = Math.max(curEnd, en);
        } else {
          runs.push([e]);
          curEnd = en;
        }
      }

      for (const run of runs) {
        const rawSegs: DoseSeg[] = run.map((e) => ({
          id: e.id,
          dose: doseOf(e.title) || e.title,
          s: fy(e.date),
          e: e.endDate ? fy(e.endDate) : END,
          ongoing: !e.endDate,
          change: null,
        }));
        // Within a run, coalesce consecutive segments at the SAME dose (repeat refills) into one.
        const segs: DoseSeg[] = [];
        for (const s of rawSegs) {
          const last = segs[segs.length - 1];
          if (last && last.dose === s.dose && s.s <= last.e + 0.05) {
            last.e = Math.max(last.e, s.e);
            last.ongoing = last.ongoing || s.ongoing;
          } else segs.push({ ...s });
        }
        const runIds = new Set(run.map((e) => e.id));
        const doseEdits = editLog
          .filter((x) => x.action === "amend" && x.newDose && runIds.has(x.eventId))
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
          t: segs.length > 1 ? drugName(run[0].title) : run[0].title,
          s: first.s,
          e: last.e,
          ongoing: last.ongoing,
          segments: segs.length > 1 ? segs : undefined,
        });
      }
    }
    medSpans.sort((a, b) => a.s - b.s);
    const spans: SpanItem[] = [...diagSpans, ...medSpans];
    const points: PointItem[] = patientEvents
      .filter((e) => !SPAN_CATS.has(e.category))
      .map((e) => ({ id: e.id, cat: e.category, t: e.title, y: fyOf(new Date(e.date)), date: e.date }))
      .sort((a, b) => a.y - b.y);
    const allDots: PointItem[] = patientEvents
      .map((e) => ({ id: e.id, cat: e.category, t: e.title, y: fyOf(new Date(e.date)), date: e.date }))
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

  // AUTO-FIT default window: frame the actual data cluster instead of a fixed recent span, so a
  // patient whose whole record sits in a narrow window opens zoomed IN on it, while a life-long
  // record opens zoomed OUT. The lone birth milestone sits decades before any care, so anchor the
  // left edge on the earliest NON-milestone event (falling back to the first event, then birth).
  const defaultWin = useMemo(() => {
    const clinical = allDots.filter((d) => d.cat !== "milestone");
    const pool = clinical.length ? clinical : allDots;
    const firstFy = pool.length ? pool[0].y : START;
    const rawSpan = Math.max(MIN_SPAN, focusEnd - firstFy);
    const pad = clamp(rawSpan * 0.12, 0.2, 1.5); // breathing room so events aren't edge-to-edge
    let s = Math.max(START, firstFy - pad);
    const e = Math.min(HORIZON, focusEnd + pad);
    if (e - s > MAX_SPAN) s = e - MAX_SPAN; // don't zoom absurdly far out on very long records
    if (e - s < MIN_SPAN) s = Math.max(START, e - MIN_SPAN);
    return { s, e };
  }, [allDots, START, focusEnd, HORIZON]);

  // Render the chart 1:1 with its container: measure the real pixel width so that hiding the summary
  // EXPANDS the timeline (more horizontal room, same text/bar sizes) instead of scaling the whole SVG.
  const wrapRef = useRef<HTMLDivElement>(null);
  const bandsRef = useRef<HTMLDivElement>(null); // the region holding BOTH bands — measured for the grid overlay
  const [W, setW] = useState(DEFAULT_W);
  const [bandsH, setBandsH] = useState(0);
  const MPLOT = W - R_L - R_PADR; // ruler time-axis width (matches FocusDetail's plot)
  // Measure the non-scrolling wrap (minus the inner panels' 8px+8px padding) so a vertical scrollbar
  // can't feed back into the width — plus the combined bands region's HEIGHT so the shared grid overlay
  // (one continuous set of year dividers drawn across BOTH bands) spans the whole thing.
  const measure = useCallback(() => {
    const el = wrapRef.current;
    if (el) {
      const w = Math.max(320, Math.round(el.clientWidth - 16));
      setW((prev) => (prev === w ? prev : w));
    }
    const b = bandsRef.current;
    if (b) {
      const h = Math.round(b.clientHeight);
      setBandsH((prev) => (prev === h ? prev : h));
    }
  }, []);
  // Re-measure after every render — catches React-driven layout changes (hiding the Summary panel,
  // collapsing the span band, filter reflows) that a ResizeObserver misses. The ResizeObserver then
  // covers pure window resizes.
  useLayoutEffect(() => {
    measure();
  });
  useEffect(() => {
    const ro = new ResizeObserver(measure);
    if (wrapRef.current) ro.observe(wrapRef.current);
    if (bandsRef.current) ro.observe(bandsRef.current);
    return () => ro.disconnect();
  }, [measure]);

  // Only matching events reach the detail bands and ruler when a filter is on. A medication course
  // stays if ANY of its dose-era segments match.
  const spanKept = (s: SpanItem) =>
    !isFilterActive || (s.segments ? s.segments.some((g) => match.matchIds.has(g.id)) : match.matchIds.has(s.id));
  const visSpans = spans.filter(spanKept);
  const visPoints = isFilterActive ? points.filter((p) => keep(p.id)) : points;
  const visDots = isFilterActive ? allDots.filter((d) => keep(d.id)) : allDots;

  const [win, setWin] = useState(defaultWin);
  // Reset the window to the auto-fit default whenever the patient changes OR the readout asks to
  // return to live. `defaultWin` changes identity with the patient (its inputs are patient-derived).
  useEffect(() => {
    setWin(defaultWin);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient.id, goLiveTick]);

  // Plain LINEAR time scale over the window — event-free stretches are NOT compressed (user preference;
  // the old broken-axis "⁄⁄ Ny" compacting is gone). The auto-fit default window still frames the data,
  // and zoom/pan behave exactly as before. Shared by both detail bands + the grid overlay.
  const detailScale = useMemo<ScaleSeg[]>(
    () => [{ t0: win.s, t1: win.e, u0: 0, u1: 1, gap: false }],
    [win.s, win.e],
  );

  // Report the window's edges to the monitor: the right edge time-travels the vitals readout; both
  // edges drive the SummaryPanel's "what's in view" activity summary.
  useEffect(() => {
    reportWindow(msFromFy(win.s), msFromFy(win.e), win.e >= END - 0.05);
  }, [win.s, win.e, END, reportWindow]);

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
      zoomAt(e.clientX, ZOOM_FACTOR(e.deltaY));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  // Wheel over the CHART BANDS also zooms — pivoting on the year under the cursor WITHIN the current
  // window — so you can dive into a dense cluster without wrestling the tiny focus box on the ruler.
  const zoomAtChart = useCallback(
    (clientX: number, factor: number) => {
      const el = miniRef.current; // ruler + chart share the same width + left inset (X0 / MPLOT)
      setWin((w) => {
        const span = w.e - w.s;
        const newSpan = clamp(span * factor, MIN_SPAN, HORIZON - START || 1);
        if (Math.abs(newSpan - span) < 1e-4) return w;
        let pivot = (w.s + w.e) / 2;
        if (el) {
          const r = el.getBoundingClientRect();
          const svgX = ((clientX - r.left) / r.width) * W;
          pivot = clamp(w.s + ((svgX - R_L) / MPLOT) * span, w.s, w.e); // year under the cursor in-window
        }
        const frac = span > 0 ? (pivot - w.s) / span : 0.5;
        const s = clamp(pivot - frac * newSpan, START, HORIZON - newSpan);
        return { s, e: s + newSpan };
      });
    },
    [START, HORIZON, W, MPLOT],
  );
  useEffect(() => {
    const el = bandsRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      // Zoom ONLY on a trackpad pinch (browsers deliver it as ctrl+wheel). A plain wheel/two-finger
      // scroll falls through so the band windows keep scrolling up/down natively.
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoomAtChart(e.clientX, ZOOM_FACTOR(e.deltaY));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAtChart]);

  // Zoom by a fixed step, centered on the current window (for the +/− buttons). factor<1 zooms IN.
  const zoomStep = useCallback(
    (factor: number) => {
      setWin((w) => {
        const span = w.e - w.s;
        const newSpan = clamp(span * factor, MIN_SPAN, HORIZON - START || 1);
        if (Math.abs(newSpan - span) < 1e-4) return w;
        const mid = (w.s + w.e) / 2;
        const s = clamp(mid - newSpan / 2, START, HORIZON - newSpan);
        return { s, e: s + newSpan };
      });
    },
    [START, HORIZON],
  );

  // ── GRAB-TO-PAN: drag the chart left/right to move through time (dragging the ruler box still works).
  // Distinguished from a click by a small movement threshold; a real pan swallows the click that follows.
  const pan = useRef<{ x0: number; s0: number; e0: number; moved: boolean; pid: number } | null>(null);
  const justPanned = useRef(false);
  const onPanDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    pan.current = { x0: e.clientX, s0: win.s, e0: win.e, moved: false, pid: e.pointerId };
    justPanned.current = false;
  };
  const onPanMove = (e: React.PointerEvent) => {
    const p = pan.current;
    if (!p) return;
    const dx = e.clientX - p.x0;
    if (!p.moved) {
      if (Math.abs(dx) < 4) return; // let clicks + vertical scrollbar drags through
      p.moved = true;
      try {
        bandsRef.current?.setPointerCapture(p.pid);
      } catch {
        /* no-op */
      }
      if (bandsRef.current) bandsRef.current.style.cursor = "grabbing";
      document.body.style.userSelect = "none"; // no text/element highlighting while dragging
    }
    const el = bandsRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const span = p.e0 - p.s0;
    const dyr = (dx * W * span) / (r.width * MPLOT); // clientX px → years
    const s = clamp(p.s0 - dyr, START, HORIZON - span); // drag right → reveal earlier time
    setWin({ s, e: s + span });
  };
  const onPanUp = () => {
    const p = pan.current;
    if (p?.moved) {
      justPanned.current = true;
      try {
        bandsRef.current?.releasePointerCapture(p.pid);
      } catch {
        /* no-op */
      }
    }
    if (bandsRef.current) bandsRef.current.style.cursor = "";
    document.body.style.userSelect = ""; // restore normal text selection
    pan.current = null;
  };
  const onBandsClickCapture = (e: React.MouseEvent) => {
    if (justPanned.current) {
      e.stopPropagation(); // a drag ended — don't let it open an event
      justPanned.current = false;
    }
  };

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

  // Does the span (Diagnoses/Medications) band actually render anything in the current window? (Mirrors
  // FocusDetail's own winSpans filter.) When it's empty — no span events, or all filtered/zoomed out —
  // we collapse it so the point band above expands into that space (expanded clusters get room).
  const hasSpanContent = visSpans.some((sp) => sp.s <= win.e && sp.e >= win.s);

  // SHARED, LABELLED, ADAPTIVE TIME GRID drawn ACROSS both bands (each band is its own scrolling SVG,
  // so per-band lines can never join across the gap). Uses the SAME axis geometry as FocusDetail
  // (X0=R_L, PLOT=MPLOT) + the shared compressed scale. Granularity adapts to the zoom: years when wide,
  // months mid-zoom, weeks when tight — each tick carries a label in the axis header.
  const ovX = (y: number) => R_L + uAt(detailScale, clamp(y, win.s, win.e)) * MPLOT;
  const ovInGap = (fy: number) => detailScale.some((s) => s.gap && fy > s.t0 + 1e-6 && fy < s.t1 - 1e-6);
  const ovGaps = detailScale
    .filter((s) => s.gap)
    .map((s) => ({
      x0: ovX(s.t0),
      x1: ovX(s.t1),
      xm: (ovX(s.t0) + ovX(s.t1)) / 2,
      years: Math.max(1, Math.round(s.t1 - s.t0)),
      key: `${Math.round(s.t0)}-${Math.round(s.t1)}`,
    }));

  const MON3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const winYears = win.e - win.s;
  const axisTicks: { x: number; label: string; major: boolean }[] = [];
  const addTick = (fyv: number, label: string, major: boolean) => {
    if (fyv < win.s - 1e-6 || fyv > win.e + 1e-6 || ovInGap(fyv)) return;
    axisTicks.push({ x: ovX(fyv), label, major });
  };
  if (winYears >= 3) {
    const step = winYears >= 40 ? 10 : winYears >= 18 ? 5 : winYears >= 8 ? 2 : 1; // years
    for (let yv = Math.ceil(win.s / step) * step; yv <= win.e; yv += step) addTick(fyOf(new Date(yv, 0, 1)), String(yv), true);
  } else if (winYears >= 0.5) {
    const mStep = winYears > 1.7 ? 3 : 1; // quarters when >~20 months in view, else months
    for (let yv = Math.floor(win.s); yv <= Math.ceil(win.e); yv++)
      for (let m = 0; m < 12; m += mStep) addTick(fyOf(new Date(yv, m, 1)), m === 0 ? `${MON3[m]} ${yv}` : MON3[m], m === 0);
  } else {
    const WEEK = 7 * 24 * 3600 * 1000; // weekly
    const start = new Date(msFromFy(win.s));
    start.setHours(0, 0, 0, 0);
    for (let ms = start.getTime(); ms <= msFromFy(win.e); ms += WEEK) {
      const d = new Date(ms);
      addTick(fyOf(d), `${MON3[d.getMonth()]} ${d.getDate()}`, d.getDate() <= 7);
    }
  }
  // Greedily flag which ticks get a header LABEL, so labels never crowd regardless of granularity.
  const labeled = new Set<number>();
  let lastLabelX = -1e9;
  axisTicks.forEach((t, i) => {
    if (t.x - lastLabelX >= 52) {
      labeled.add(i);
      lastLabelX = t.x;
    }
  });

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <div className={styles.head}>
        <div className={styles.headText}>
          <div className={styles.title}>
            {t("Timeline")} <span className={styles.concept}>{t("Recent focus + age ruler")}</span>
            <ViewToggle view={view} onChange={onView} />
            {/* view controls: zoom in / zoom out / re-center (to the auto-fit starting view) */}
            <div className={styles.viewControls}>
              <button type="button" className={styles.viewBtn} onClick={() => zoomStep(0.7)} title={t("Zoom in")} aria-label={t("Zoom in")}>
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round">
                  <circle cx="10.5" cy="10.5" r="6.5" />
                  <line x1="15.5" y1="15.5" x2="21" y2="21" />
                  <line x1="10.5" y1="7.5" x2="10.5" y2="13.5" />
                  <line x1="7.5" y1="10.5" x2="13.5" y2="10.5" />
                </svg>
              </button>
              <button type="button" className={styles.viewBtn} onClick={() => zoomStep(1 / 0.7)} title={t("Zoom out")} aria-label={t("Zoom out")}>
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round">
                  <circle cx="10.5" cy="10.5" r="6.5" />
                  <line x1="15.5" y1="15.5" x2="21" y2="21" />
                  <line x1="7.5" y1="10.5" x2="13.5" y2="10.5" />
                </svg>
              </button>
              <button type="button" className={styles.viewBtn} onClick={() => setWin(defaultWin)} title={t("Recenter")} aria-label={t("Recenter")}>
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round">
                  <circle cx="12" cy="12" r="5.5" />
                  <line x1="12" y1="1.5" x2="12" y2="5.5" />
                  <line x1="12" y1="18.5" x2="12" y2="22.5" />
                  <line x1="1.5" y1="12" x2="5.5" y2="12" />
                  <line x1="18.5" y1="12" x2="22.5" y2="12" />
                  <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
                </svg>
              </button>
            </div>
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

      {/* TIME-AXIS HEADER — the labelled scale for the detail bands (adaptive years / months / weeks).
          Its ticks line up with the grid dividers drawn behind the bands below. */}
      <svg className={styles.timeAxis} viewBox={`0 0 ${W} ${AXIS_H}`} width="100%" height={AXIS_H} preserveAspectRatio="none" aria-hidden>
        <line x1={R_L} x2={R_L + MPLOT} y1={AXIS_H - 0.5} y2={AXIS_H - 0.5} stroke={tk.divider} strokeWidth={1} vectorEffect="non-scaling-stroke" />
        {ovGaps.map((g) => (
          <text key={`axgap-${g.key}`} x={g.xm} y={AXIS_H - 6} textAnchor="middle" className={styles.axisGap}>{`⁄⁄ ${g.years}y`}</text>
        ))}
        {axisTicks.map((tk2, i) => (
          <g key={`ax-${i}`}>
            <line x1={tk2.x} x2={tk2.x} y1={AXIS_H - 5} y2={AXIS_H} stroke={tk.divider} strokeWidth={1} vectorEffect="non-scaling-stroke" />
            {labeled.has(i) && (
              <text x={tk2.x} y={AXIS_H - 8} textAnchor="middle" className={tk2.major ? styles.axisLabelMajor : styles.axisLabel}>
                {tk2.label}
              </text>
            )}
          </g>
        ))}
      </svg>

      {/* Both detail bands live in one positioned region so a single grid overlay can draw the time
          dividers continuously across them (per-band SVGs can't join a line across the gap between).
          Grab-to-pan + wheel-zoom live here. */}
      <div
        className={styles.bands}
        ref={bandsRef}
        onPointerDown={onPanDown}
        onPointerMove={onPanMove}
        onPointerUp={onPanUp}
        onPointerCancel={onPanUp}
        onClickCapture={onBandsClickCapture}
      >
        {/* POINT events (single moments) — the band ABOVE the ruler */}
        <div className={styles.bandScroll}>
          <FocusDetail
            key={`pts-${patient.id}`}
            bare
            width={W}
            spans={[]}
            points={visPoints}
            win={win}
            scale={detailScale}
            todayYr={END}
            openEvent={openEvent}
            selectedEventId={selectedEventId}
            highlightLabel={highlightLabel}
          />
        </div>

        {/* TIME-BASED events (conditions + medication courses) — collapsed when it has no visible spans
            so the point band above can expand into the freed space. */}
        <div className={styles.bandScroll} style={hasSpanContent ? undefined : { display: "none" }}>
          <FocusDetail
            key={`spn-${patient.id}`}
            bare
            width={W}
            spans={visSpans}
            points={[]}
            win={win}
            scale={detailScale}
            todayYr={END}
            openEvent={openEvent}
            selectedEventId={selectedEventId}
            highlightLabel={highlightLabel}
          />
        </div>

        {/* the shared time grid — sits BEHIND both bands (faint) so the dividers run continuously from
            the top band through to the bottom band WITHOUT slicing across the bars/pills on top */}
        {bandsH > 0 && (
          <svg
            className={styles.gridOverlay}
            viewBox={`0 0 ${W} ${bandsH}`}
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            aria-hidden
          >
            {ovGaps.map((g) => (
              <g key={`ovgap-${g.key}`}>
                <rect x={g.x0} y={0} width={Math.max(1, g.x1 - g.x0)} height={bandsH} fill={tk.inset} opacity={0.5} />
                <line x1={g.x0} x2={g.x0} y1={0} y2={bandsH} stroke={tk.divider} strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
                <line x1={g.x1} x2={g.x1} y1={0} y2={bandsH} stroke={tk.divider} strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
              </g>
            ))}
            {axisTicks.map((t2, i) => (
              <line
                key={`ovt-${i}`}
                x1={t2.x}
                x2={t2.x}
                y1={0}
                y2={bandsH}
                stroke={tk.divider}
                strokeWidth={1}
                opacity={t2.major ? 0.85 : 0.4}
                vectorEffect="non-scaling-stroke"
                shapeRendering="crispEdges"
              />
            ))}
          </svg>
        )}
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
