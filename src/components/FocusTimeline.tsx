import { useEffect, useMemo, useRef, useState } from "react";
import { useDashboard } from "../state/DashboardContext";
import type { EventCategory, MedicalEvent } from "../data/types";
import { categoryColor } from "../theme/tokens";
import { CategoryIcon } from "./CategoryIcon";
import { v as tk } from "../theme/vars";
import { FocusDetail, type DoseSeg } from "./FocusDetail";
import { drugKey, drugName, doseOf } from "../timeline/adapt";
import styles from "./FocusTimeline.module.css";

/**
 * Recent Focus + Minimap — spend the pixels where the clinician looks. A large DETAIL panel shows a
 * movable window of the record (default: the last 5 years) with every event labelled; a small
 * MINIMAP below compresses the whole life into a dot strip carrying a draggable "focus window".
 * Drag / resize the blue box (or click the strip) to move the window — the detail panel re-renders
 * to whatever slice you brush. Clicking any bar/dot opens the shared DetailPanel.
 */

const YEAR_MS = 365.25 * 24 * 3600 * 1000;
const fyOf = (d: Date): number =>
  d.getFullYear() + (d.getTime() - new Date(d.getFullYear(), 0, 1).getTime()) / YEAR_MS;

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

const VIEW_W = 1160;
// minimap geometry
const MPADL = 12;
const MPLOT = VIEW_W - 24;
const MH = 64;
const MBASE = 33; // baseline y
const WIN_Y = 15;
const WIN_H = 36;

const MIN_SPAN = 1;
const DEFAULT_SPAN = 5;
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
export function FocusTimeline() {
  const { patient, patientEvents, today, openEvent, selectedEventId, match, isFilterActive, editLog } = useDashboard();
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
  // Only matching events reach the detail panel and minimap when a filter is on. A medication course
  // stays if ANY of its dose-era segments match.
  const spanKept = (s: SpanItem) =>
    !isFilterActive || (s.segments ? s.segments.some((g) => match.matchIds.has(g.id)) : match.matchIds.has(s.id));
  const visSpans = spans.filter(spanKept);
  const visPoints = isFilterActive ? points.filter((p) => keep(p.id)) : points;
  const visDots = isFilterActive ? allDots.filter((d) => keep(d.id)) : allDots;

  const [win, setWin] = useState(() => ({ s: Math.max(START, END - DEFAULT_SPAN), e: END }));
  // Reset the window to "recent" whenever the patient (and thus the life range) changes.
  useEffect(() => {
    setWin({ s: Math.max(START, END - DEFAULT_SPAN), e: END });
  }, [patient.id, START, END]);

  const miniRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ mode: "move" | "l" | "r"; startYr: number; w0: { s: number; e: number } } | null>(null);

  // whole-life year at a client X on the minimap
  const yearAt = (clientX: number): number => {
    const el = miniRef.current;
    if (!el) return win.s;
    const r = el.getBoundingClientRect();
    const svgX = ((clientX - r.left) / r.width) * VIEW_W;
    return START + ((svgX - MPADL) / MPLOT) * (END - START);
  };
  const onDown = (mode: "move" | "l" | "r" | "jump") => (e: React.PointerEvent) => {
    e.preventDefault(); // stop the browser starting a text selection under the drag
    e.stopPropagation();
    document.body.style.userSelect = "none"; // …and none anywhere else while dragging
    miniRef.current?.setPointerCapture?.(e.pointerId);
    const yr = yearAt(e.clientX);
    if (mode === "jump") {
      const span = win.e - win.s;
      let s = clamp(yr - span / 2, START, END - span);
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
      let s = clamp(d.w0.s + (yr - d.startYr), START, END - span);
      setWin({ s, e: s + span });
    } else if (d.mode === "l") {
      setWin({ s: clamp(yr, START, d.w0.e - MIN_SPAN), e: d.w0.e });
    } else {
      setWin({ s: d.w0.s, e: clamp(yr, d.w0.s + MIN_SPAN, END) });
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

  const mX = (y: number) => MPADL + ((y - START) / (END - START || 1)) * MPLOT;
  // minimap decade ticks (every 20y)
  const mTicks: number[] = [];
  for (let yr = Math.ceil(START / 20) * 20; yr <= END; yr += 20) mTicks.push(yr);

  const wx0 = mX(win.s);
  const wx1 = mX(win.e);
  const todayYr = new Date(today).getFullYear();

  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <div className={styles.headText}>
          <div className={styles.title}>
            {patient.name} <span className={styles.concept}>Recent focus + minimap</span>
          </div>
          <div className={styles.sub}>
            The window below shows <b>{(win.e - win.s).toFixed(1)} years</b> in detail (
            {Math.round(win.s)}–{Math.round(win.e)}). Drag the blue box on the minimap to move it; drag its
            edges to widen the range.
          </div>
        </div>
        <div className={styles.legend}>
          {[...cats].map((c) => (
            <span key={c} className={styles.legendItem}>
              <CategoryIcon cat={c} size={14} color={categoryColor[c]} className={styles.legendIcon} />
              {CAT_LABEL[c]}
            </span>
          ))}
        </div>
      </div>

      {/* DETAIL panel (scrolls if tall) */}
      <div className={styles.detailScroll}>
        <FocusDetail
          spans={visSpans}
          points={visPoints}
          win={win}
          todayYr={todayYr}
          openEvent={openEvent}
          selectedEventId={selectedEventId}
        />
      </div>

      {/* MINIMAP (pinned) with the draggable focus window */}
      <div className={styles.miniPinned}>
        <svg
          ref={miniRef}
          viewBox={`0 0 ${VIEW_W} ${MH}`}
          width="100%"
          preserveAspectRatio="xMidYMid meet"
          className={styles.miniSvg}
          onPointerMove={onMoveMini}
          onPointerUp={onUpMini}
          onPointerCancel={onUpMini}
        >
          <text x={MPADL} y={12} className={styles.dtHeader}>
            WHOLE LIFE · drag to focus
          </text>
          {/* baseline */}
          <line x1={MPADL} x2={MPADL + MPLOT} y1={MBASE} y2={MBASE} stroke={tk.borderStrong} strokeWidth={1.5} />
          {/* click-anywhere track */}
          <rect x={MPADL} y={WIN_Y} width={MPLOT} height={WIN_H} fill="transparent" className={styles.track} onPointerDown={onDown("jump")} />
          {/* all events as dots */}
          {visDots.map((d) => (
            <circle key={d.id} cx={mX(d.y)} cy={MBASE} r={3} fill={categoryColor[d.cat]} opacity={0.85} pointerEvents="none" />
          ))}
          {/* minimap year ticks */}
          {mTicks.map((yr) => (
            <text key={`mt${yr}`} x={mX(yr)} y={MH - 4} textAnchor="middle" className={styles.miniYear}>
              {yr}
            </text>
          ))}
          {/* ---- the draggable focus window ---- */}
          <rect
            className={styles.winBox}
            x={wx0}
            y={WIN_Y}
            width={Math.max(6, wx1 - wx0)}
            height={WIN_H}
            rx={4}
            onPointerDown={onDown("move")}
          />
          {/* grip in the centre so it reads as draggable */}
          {[-3, 0, 3].map((o) => (
            <line key={o} x1={(wx0 + wx1) / 2 + o} x2={(wx0 + wx1) / 2 + o} y1={MBASE - 6} y2={MBASE + 6} stroke={tk.primary} strokeWidth={1} opacity={0.5} pointerEvents="none" />
          ))}
          {/* resize handles + visible edge grips */}
          <rect className={styles.winHandle} x={wx0 - 4} y={WIN_Y} width={9} height={WIN_H} onPointerDown={onDown("l")} />
          <rect className={styles.winHandle} x={wx1 - 5} y={WIN_Y} width={9} height={WIN_H} onPointerDown={onDown("r")} />
          {[wx0, wx1].map((gx, k) => (
            <line key={`eg${k}`} x1={gx} x2={gx} y1={MBASE - 8} y2={MBASE + 8} stroke={tk.primary} strokeWidth={2} opacity={0.55} pointerEvents="none" />
          ))}
        </svg>
      </div>
    </div>
  );
}
