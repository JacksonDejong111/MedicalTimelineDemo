import type { EventCategory } from "../data/types";
import { useI18n } from "../i18n/i18n";
import { categoryColor, vitalColor } from "../theme/tokens";
import { CATEGORY_ORDER } from "../data/categories";
import { v as tk } from "../theme/vars";
import { CategoryIcon } from "./CategoryIcon";
import styles from "./FocusDetail.module.css";

/**
 * Shared "focus detail" panel used by the Focus and Ribbon+Focus timelines. Renders a linear window
 * of the record: condition/med SPANS as labelled bars, and each populated point-category as a lane.
 *
 * Each point event is ONE unit — its dot and label form a single box that moves together. Within a
 * lane, boxes are packed into non-overlapping rows (a box that would collide drops to the next row),
 * so dots and labels never overlap and the whole box (dot + name) is a single clickable target.
 * Filtered-out events (per `isDim`) fade to a faint dot strip at the bottom of the lane.
 */

/** One dose era of a medication course (e.g. "500mg" 2006→2023, "1000mg" 2023→now). */
export interface DoseSeg {
  id: string; // the underlying order event this segment opens (for click → detail)
  dose: string;
  s: number;
  e: number;
  ongoing: boolean;
  change: "up" | "down" | null; // vs the previous segment's dose
}
export interface DSpan {
  id: string;
  cat: EventCategory;
  t: string;
  s: number;
  e: number;
  ongoing: boolean;
  /** For a medication with dose changes: the dose eras. Absent for single-dose meds & diagnoses. */
  segments?: DoseSeg[];
}
export interface DPoint {
  id: string;
  cat: EventCategory;
  t: string;
  y: number;
}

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
const POINT_ORDER = CATEGORY_ORDER.filter((c) => !SPAN_CATS.has(c));

const PADL = 14;
const PADR = 16;
const LGUT = 86; // left gutter reserved for lane names
const X0 = PADL + LGUT; // where the time axis starts
const TOP = 28;
const AXIS = 24;
const BAR_H = 16;
const SPAN_ROW = 34;
// point-lane packing
const ICON = 16; // event marker icon size
const DOT_R = ICON / 2; // half the icon, for hit-box math
const DOT_GAP = 11; // px between the icon and its label
const CHAR_W = 6.3; // ~px per label char at 11px
const LEVEL_H = 18; // height of one packed row (dot + label)
const BOX_PAD = 9; // min horizontal gap between two boxes on the same row
const LANE_VPAD = 6;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Mix a #rrggbb hex toward white (t>0) or black (t<0) by |t|. Used for bar gradients + borders. */
const shade = (hex: string, t: number) => {
  const to = t >= 0 ? 255 : 0;
  const k = Math.abs(t);
  const ch = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(v + (to - v) * k);
  };
  return `rgb(${ch(1)}, ${ch(3)}, ${ch(5)})`;
};
const SPAN_BORDER = (cat: EventCategory) => shade(categoryColor[cat], -0.3);

interface Boxed {
  p: DPoint;
  dx: number;
  right: boolean; // label to the right of the dot?
  boxL: number;
  boxR: number;
  lvl: number;
}
type LaidRow =
  | { kind: "span"; sp: DSpan; y: number; h: number }
  | { kind: "lane"; cat: EventCategory; items: Boxed[]; y: number; h: number };

interface Props {
  spans: DSpan[];
  points: DPoint[];
  win: { s: number; e: number };
  todayYr: number;
  openEvent: (id: string) => void;
  selectedEventId: string | null;
  /** Measured pixel width of the container → the SVG renders 1:1 (expands, not zooms). */
  width: number;
  /** Title fragment of a vital channel hovered in the masthead → matching lab dots light up. */
  highlightLabel?: string | null;
}

export function FocusDetail({ spans, points, win, todayYr, openEvent, selectedEventId, width, highlightLabel }: Props) {
  const { t } = useI18n();
  const VIEW_W = width;
  const PLOT = VIEW_W - PADL - PADR - LGUT; // time-axis width in px (1:1 with the container)
  const hotKey = highlightLabel?.toLowerCase() ?? null;
  const winYrs = win.e - win.s;
  const pxD = (y: number) => X0 + ((clamp(y, win.s, win.e) - win.s) / (winYrs || 1)) * PLOT;
  const truncate = (s: string, w: number) => {
    const max = Math.floor((w - 6) / 4.35);
    return max < 2 ? "" : s.length <= max ? s : s.slice(0, Math.max(1, max - 1)) + "…";
  };

  const winSpans = spans.filter((sp) => sp.s <= win.e && sp.e >= win.s);
  const winPts = points.filter((p) => p.y >= win.s - 0.001 && p.y <= win.e + 0.001);
  const byCat = new Map<EventCategory, DPoint[]>();
  for (const p of winPts) {
    let a = byCat.get(p.cat);
    if (!a) byCat.set(p.cat, (a = []));
    a.push(p);
  }

  const rows: LaidRow[] = [];
  let y = TOP;
  for (const sp of winSpans) {
    rows.push({ kind: "span", sp, y, h: SPAN_ROW });
    y += SPAN_ROW;
  }
  for (const cat of POINT_ORDER) {
    const pts = byCat.get(cat);
    if (!pts) continue;
    const items: Boxed[] = pts.map((p) => {
      const dx = pxD(p.y);
      const lw = p.t.length * CHAR_W;
      const right = dx + DOT_GAP + lw <= X0 + PLOT - 2; // does the label fit to the right?
      return {
        p,
        dx,
        right,
        boxL: right ? dx - DOT_R - 2 : dx - DOT_GAP - lw - 2,
        boxR: right ? dx + DOT_GAP + lw + 2 : dx + DOT_R + 2,
        lvl: 0,
      };
    });
    // pack the boxes into rows (greedy interval colouring by left edge)
    const sorted = [...items].sort((a, b) => a.boxL - b.boxL);
    const levelEnd: number[] = [];
    for (const it of sorted) {
      let lvl = 0;
      while (lvl < levelEnd.length && it.boxL < levelEnd[lvl] + BOX_PAD) lvl++;
      levelEnd[lvl] = it.boxR;
      it.lvl = lvl;
    }
    const nLevels = Math.max(1, levelEnd.length);
    const h = LANE_VPAD * 2 + nLevels * LEVEL_H;
    rows.push({ kind: "lane", cat, items, y, h });
    y += h;
  }
  const H = Math.max(TOP + AXIS + SPAN_ROW, y + AXIS);

  const dTicks: number[] = [];
  for (let yr = Math.ceil(win.s); yr <= win.e + 0.001; yr++) dTicks.push(yr);

  return (
    <svg viewBox={`0 0 ${VIEW_W} ${H}`} width="100%" preserveAspectRatio="xMidYMid meet" className={styles.svg}>
      <defs>
        {(Object.keys(categoryColor) as EventCategory[]).map((c) => (
          <linearGradient key={c} id={`fdGrad-${c}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={shade(categoryColor[c], 0.2)} />
            <stop offset="52%" stopColor={categoryColor[c]} />
            <stop offset="100%" stopColor={shade(categoryColor[c], -0.12)} />
          </linearGradient>
        ))}
        {/* soft depth under the condition/med bars */}
        <filter id="fdBarShadow" x="-20%" y="-40%" width="140%" height="185%">
          <feDropShadow dx="0" dy="1" stdDeviation="0.9" floodColor="#0b1220" floodOpacity="0.26" />
        </filter>
      </defs>
      <text x={PADL} y={15} className={styles.dtHeader}>
        {t("IN DETAIL · {from}–{to}", { from: Math.round(win.s), to: Math.round(win.e) })}
      </text>
      {dTicks.map((yr) => (
        <g key={`dt${yr}`}>
          <line x1={pxD(yr)} x2={pxD(yr)} y1={TOP - 6} y2={H - AXIS + 6} stroke={tk.divider} strokeWidth={1} shapeRendering="crispEdges" />
          <text x={pxD(yr)} y={H - 8} textAnchor="middle" className={yr === todayYr ? styles.yearNow : styles.year}>
            {yr}
          </text>
        </g>
      ))}

      {/* live "now" sweep — the present moment, in ECG green (the monitor metaphor) */}
      {todayYr > win.s && todayYr <= win.e + 0.001 && (
        <g pointerEvents="none">
          <line x1={pxD(todayYr)} x2={pxD(todayYr)} y1={TOP - 11} y2={H - AXIS + 6} stroke={vitalColor.ecg} strokeWidth={1.4} opacity={0.85} />
          <circle cx={pxD(todayYr)} cy={TOP - 11} r={3} className={styles.nowPing} fill={vitalColor.ecg} />
          <circle cx={pxD(todayYr)} cy={TOP - 11} r={3} fill={vitalColor.ecg} />
          <text x={pxD(todayYr) - 5} y={TOP - 7} textAnchor="end" className={styles.nowLabel}>
            {t("NOW")}
          </text>
        </g>
      )}

      {rows.map((row) => {
        if (row.kind === "span") {
          const sp = row.sp;
          const mid = row.y + row.h / 2;
          const x0 = pxD(Math.max(sp.s, win.s));
          const w = Math.max(3, pxD(Math.min(sp.e, win.e)) - x0);
          const sel = sp.id === selectedEventId;
          // ── medication with dose changes → ONE continuous bar, segmented + change markers ──
          if (sp.segments && sp.segments.length > 1) {
            const segs = sp.segments.filter((g) => g.e >= win.s - 0.01 && g.s <= win.e + 0.01);
            return (
              <g key={sp.id}>
                {segs.map((g, i) => {
                  const gx0 = pxD(Math.max(g.s, win.s));
                  const gw = Math.max(2, pxD(Math.min(g.e, win.e)) - gx0);
                  const first = i === 0;
                  const gsel = g.id === selectedEventId;
                  const label = first ? `${sp.t} ${g.dose}` : g.dose;
                  const showLabel = gw > (first ? 46 : 28);
                  return (
                    <g key={g.id} className={styles.mark} onClick={() => openEvent(g.id)}>
                      <rect
                        x={gx0}
                        y={mid - BAR_H / 2}
                        width={gw}
                        height={BAR_H}
                        rx={4}
                        fill="url(#fdGrad-medication)"
                        opacity={gsel ? 1 : Math.max(0.62, 0.96 - i * 0.15)}
                        stroke={gsel ? tk.ink : SPAN_BORDER("medication")}
                        strokeWidth={gsel ? 2 : 1}
                        filter="url(#fdBarShadow)"
                      >
                        <title>{`${sp.t} ${g.dose} · ${Math.round(g.s)}–${g.ongoing ? "present" : Math.round(g.e)}`}</title>
                      </rect>
                      {first && showLabel && <CategoryIcon cat="medication" x={gx0 + 5} y={mid - 6.5} size={13} color="#fff" />}
                      {showLabel && (
                        <text x={gx0 + (first ? 21 : 6)} y={mid + 3.8} className={styles.barLabel}>
                          {truncate(label, gw - (first ? 19 : 5))}
                        </text>
                      )}
                    </g>
                  );
                })}
                {segs.map((g, i) => {
                  if (i === 0 || !(g.s > win.s + 0.02)) return null; // internal dose-change boundary
                  const bx = pxD(g.s);
                  const segW = pxD(Math.min(g.e, win.e)) - bx;
                  const narrow = segW < 34; // segment too small to carry its own dose label (e.g. changed today)
                  const arrow = g.change === "down" ? "↓" : "↑";
                  return (
                    <g key={`chg-${g.id}`} pointerEvents="none">
                      <line x1={bx} x2={bx} y1={mid - BAR_H / 2 - 1} y2={mid + BAR_H / 2 + 1} stroke={tk.surface} strokeWidth={2} />
                      <text x={narrow ? bx - 2 : bx} y={mid - BAR_H / 2 - 3} textAnchor={narrow ? "end" : "middle"} className={styles.doseArrow}>
                        {narrow ? `${arrow} ${g.dose}` : arrow}
                      </text>
                    </g>
                  );
                })}
                {sp.s < win.s && (
                  <text x={X0 - 3} y={mid + 4} textAnchor="end" className={styles.contCue}>
                    ‹
                  </text>
                )}
              </g>
            );
          }
          return (
            <g key={sp.id} className={styles.mark} onClick={() => openEvent(sp.id)}>
              <rect
                x={x0}
                y={mid - BAR_H / 2}
                width={w}
                height={BAR_H}
                rx={5}
                fill={`url(#fdGrad-${sp.cat})`}
                opacity={sel ? 1 : 0.96}
                stroke={sel ? tk.ink : SPAN_BORDER(sp.cat)}
                strokeWidth={sel ? 2 : 1}
                filter="url(#fdBarShadow)"
              >
                <title>{`${sp.t} · since ${Math.round(sp.s)} · ${sp.ongoing ? "ongoing" : "ended " + Math.round(sp.e)}`}</title>
              </rect>
              {sp.s < win.s && (
                <text x={x0 - 3} y={mid + 4} textAnchor="end" className={styles.contCue}>
                  ‹
                </text>
              )}
              {w > 30 && <CategoryIcon cat={sp.cat} x={x0 + 5} y={mid - 6.5} size={13} color="#fff" />}
              <text x={x0 + (w > 30 ? 21 : 8)} y={mid + 3.8} className={styles.barLabel}>
                {truncate(sp.t, w - (w > 30 ? 19 : 6))}
              </text>
            </g>
          );
        }
        // point-event lane: each icon+label is one packed, non-overlapping box on a light-grey chip
        const rowY = (lvl: number) => row.y + LANE_VPAD + lvl * LEVEL_H + LEVEL_H / 2;
        return (
          <g key={`lane-${row.cat}`}>
            <rect x={0} y={row.y} width={VIEW_W} height={row.h} fill={tk.inset} opacity={0.35} />
            <line x1={X0} x2={X0} y1={row.y} y2={row.y + row.h} stroke={tk.divider} strokeWidth={1} />
            <CategoryIcon cat={row.cat} x={PADL} y={row.y + row.h / 2 - 7} size={14} color={categoryColor[row.cat]} />
            <text x={PADL + 19} y={row.y + row.h / 2 + 3.5} className={styles.laneLabel}>
              {t(CAT_LABEL[row.cat])}
            </text>
            {row.items.map((it) => {
              const cy = rowY(it.lvl);
              const sel = it.p.id === selectedEventId;
              const hot = hotKey != null && it.p.t.toLowerCase().includes(hotKey);
              const dimmed = hotKey != null && !hot;
              return (
                <g key={it.p.id} className={styles.mark} onClick={() => openEvent(it.p.id)} opacity={dimmed ? 0.3 : 1}>
                  {/* light-grey chip behind the whole icon + label (also the click target) */}
                  <rect
                    x={it.boxL}
                    y={cy - LEVEL_H / 2 + 1}
                    width={it.boxR - it.boxL}
                    height={LEVEL_H - 2}
                    rx={4}
                    className={sel ? styles.evtBoxSel : hot ? styles.evtBoxHot : styles.evtBox}
                  >
                    <title>{`${it.p.t} · ${it.p.y.toFixed(1)} · ${CAT_LABEL[it.p.cat]}`}</title>
                  </rect>
                  <CategoryIcon cat={it.p.cat} x={it.dx - ICON / 2} y={cy - ICON / 2} size={ICON} color={categoryColor[it.p.cat]} />
                  <text x={it.right ? it.dx + DOT_GAP : it.dx - DOT_GAP} y={cy + 3.6} textAnchor={it.right ? "start" : "end"} className={styles.evtLabel}>
                    {it.p.t}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}

      {rows.length === 0 && (
        <text x={VIEW_W / 2} y={TOP + SPAN_ROW} textAnchor="middle" className={styles.empty}>
          {t("No events in this window — drag the blue box to a period with activity.")}
        </text>
      )}
    </svg>
  );
}
