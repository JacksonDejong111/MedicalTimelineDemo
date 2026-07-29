import { useState } from "react";
import type { EventCategory } from "../data/types";
import { useI18n } from "../i18n/i18n";
import { categoryColor } from "../theme/tokens";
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
// clustering: dense point events merge into one expandable cell
const MERGE_MAX_CHARS = 22; // cap on a merged cell's summary label
const EXP_ITEM_H = 18; // row height inside an expanded cluster
const EXP_PAD = 8; // bottom padding under an expanded cluster's list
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

/** One placed cell in a point-lane: a single event, or a MERGED cluster of nearby events. */
interface ClusterBox {
  key: string;
  cat: EventCategory;
  events: DPoint[]; // 1 = single event, ≥2 = merged
  merged: boolean;
  cx: number; // marker x (cluster centroid)
  right: boolean; // label to the right of the dot?
  boxL: number;
  boxR: number;
  label: string; // single: the title; merged: the distinct titles, joined + truncated
  lvl: number;
}
type LaidRow =
  | { kind: "span"; sp: DSpan; y: number; h: number }
  | { kind: "lane"; cat: EventCategory; clusters: ClusterBox[]; nLevels: number; y: number; h: number };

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
  /** Bare band: drop the "IN DETAIL" header + bottom year axis (the shared age ruler carries those),
   *  so this instance is just a clean strip of events. Used for the split points/spans bands. */
  bare?: boolean;
}

export function FocusDetail({ spans, points, win, todayYr, openEvent, selectedEventId, width, highlightLabel, bare }: Props) {
  const { t } = useI18n();
  // which merged clusters are expanded into their vertical list (keyed by cluster key)
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const toggleCluster = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const topPad = bare ? 10 : TOP;
  const botPad = bare ? 10 : AXIS;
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
  // group consecutive same-category span bars (diagnoses, then medications) so each group gets ONE
  // left-gutter category indicator — the same icon+label the point lanes carry.
  const spanGroups: { cat: EventCategory; y: number; h: number }[] = [];
  let y = topPad;
  for (const sp of winSpans) {
    const g = spanGroups[spanGroups.length - 1];
    if (g && g.cat === sp.cat) g.h += SPAN_ROW;
    else spanGroups.push({ cat: sp.cat, y, h: SPAN_ROW });
    rows.push({ kind: "span", sp, y, h: SPAN_ROW });
    y += SPAN_ROW;
  }
  for (const cat of POINT_ORDER) {
    const pts = byCat.get(cat);
    if (!pts) continue;
    // 1) MERGE: walk events left→right; if the previous label would collide with this dot, they join
    //    the same cluster (so when the window widens and events pile up, they stack into one cell).
    const withX = pts.map((p) => ({ p, dx: pxD(p.y), lw: p.t.length * CHAR_W })).sort((a, b) => a.dx - b.dx);
    const raw: { key: string; events: DPoint[]; dxs: number[]; lastDx: number; lastLw: number }[] = [];
    for (const it of withX) {
      const last = raw[raw.length - 1];
      if (last && it.dx - DOT_R < last.lastDx + DOT_GAP + last.lastLw + BOX_PAD) {
        last.events.push(it.p);
        last.dxs.push(it.dx);
        last.lastDx = it.dx;
        last.lastLw = it.lw;
      } else {
        raw.push({ key: `${cat}-${it.p.id}`, events: [it.p], dxs: [it.dx], lastDx: it.dx, lastLw: it.lw });
      }
    }
    // 2) place each cluster as a box (single = full title; merged = distinct titles joined + a count)
    const clusters: ClusterBox[] = raw.map((c) => {
      const cx = (c.dxs[0] + c.dxs[c.dxs.length - 1]) / 2;
      const merged = c.events.length > 1;
      let label: string;
      let lw: number;
      if (merged) {
        const uniq = [...new Set(c.events.map((e) => e.t))].join(" · ");
        label = uniq.length > MERGE_MAX_CHARS ? uniq.slice(0, MERGE_MAX_CHARS - 1) + "…" : uniq;
        lw = label.length * CHAR_W + 22; // + the count badge
      } else {
        label = c.events[0].t;
        lw = label.length * CHAR_W;
      }
      const right = cx + DOT_GAP + lw <= X0 + PLOT - 2;
      return {
        key: c.key,
        cat,
        events: c.events,
        merged,
        cx,
        right,
        label,
        boxL: right ? cx - DOT_R - 2 : cx - DOT_GAP - lw - 2,
        boxR: right ? cx + DOT_GAP + lw + 2 : cx + DOT_R + 2,
        lvl: 0,
      };
    });
    // 3) pack cluster-boxes into rows (greedy interval colouring by left edge)
    const sorted = [...clusters].sort((a, b) => a.boxL - b.boxL);
    const levelEnd: number[] = [];
    for (const it of sorted) {
      let lvl = 0;
      while (lvl < levelEnd.length && it.boxL < levelEnd[lvl] + BOX_PAD) lvl++;
      levelEnd[lvl] = it.boxR;
      it.lvl = lvl;
    }
    const nLevels = Math.max(1, levelEnd.length);
    // 4) any expanded cluster drops a vertical list below the packed rows → reserve that height
    const expandH = clusters.reduce((m, c) => (expanded.has(c.key) ? Math.max(m, c.events.length * EXP_ITEM_H + EXP_PAD) : m), 0);
    const h = LANE_VPAD * 2 + nLevels * LEVEL_H + expandH;
    rows.push({ kind: "lane", cat, clusters, nLevels, y, h });
    y += h;
  }
  const H = bare ? Math.max(topPad + SPAN_ROW - 6, y + botPad) : Math.max(TOP + AXIS + SPAN_ROW, y + AXIS);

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
      {!bare && (
        <text x={PADL} y={15} className={styles.dtHeader}>
          {t("IN DETAIL · {from}–{to}", { from: Math.round(win.s), to: Math.round(win.e) })}
        </text>
      )}
      {dTicks.map((yr) => (
        <g key={`dt${yr}`}>
          <line x1={pxD(yr)} x2={pxD(yr)} y1={bare ? 2 : TOP - 6} y2={bare ? H - 2 : H - AXIS + 6} stroke={tk.divider} strokeWidth={1} shapeRendering="crispEdges" />
          {!bare && (
            <text x={pxD(yr)} y={H - 8} textAnchor="middle" className={yr === todayYr ? styles.yearNow : styles.year}>
              {yr}
            </text>
          )}
        </g>
      ))}

      {/* left-gutter category indicators for the span bars (Diagnoses / Medications) — the same faint
          lane + icon + label the point lanes carry; drawn behind the bars. */}
      {spanGroups.map((g) => (
        <g key={`sg-${g.cat}-${Math.round(g.y)}`} pointerEvents="none">
          <rect x={0} y={g.y} width={VIEW_W} height={g.h} fill={tk.inset} opacity={0.35} />
          <line x1={X0} x2={X0} y1={g.y} y2={g.y + g.h} stroke={tk.divider} strokeWidth={1} />
          <CategoryIcon cat={g.cat} x={PADL} y={g.y + g.h / 2 - 7} size={14} color={categoryColor[g.cat]} />
          <text x={PADL + 19} y={g.y + g.h / 2 + 3.5} className={styles.laneLabel}>
            {t(CAT_LABEL[g.cat])}
          </text>
        </g>
      ))}

      {rows.map((row) => {
        if (row.kind === "span") {
          const sp = row.sp;
          const mid = row.y + row.h / 2;
          const x0 = pxD(Math.max(sp.s, win.s));
          const w = Math.max(3, pxD(sp.ongoing ? win.e : Math.min(sp.e, win.e)) - x0);
          const sel = sp.id === selectedEventId;
          // ── medication with dose changes → ONE continuous bar, segmented + change markers ──
          if (sp.segments && sp.segments.length > 1) {
            const segs = sp.segments.filter((g) => g.e >= win.s - 0.01 && g.s <= win.e + 0.01);
            return (
              <g key={sp.id}>
                {segs.map((g, i) => {
                  const gx0 = pxD(Math.max(g.s, win.s));
                  const gw = Math.max(2, pxD(g.ongoing ? win.e : Math.min(g.e, win.e)) - gx0);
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
        // point-event lane — clusters: single events render as a chip; dense ones MERGE into one cell
        // that expands (click) into a vertical list of its events, connected by a grey line.
        const rowY = (lvl: number) => row.y + LANE_VPAD + lvl * LEVEL_H + LEVEL_H / 2;
        const stackTop = row.y + LANE_VPAD + row.nLevels * LEVEL_H + 4;
        return (
          <g key={`lane-${row.cat}`}>
            <rect x={0} y={row.y} width={VIEW_W} height={row.h} fill={tk.inset} opacity={0.35} />
            <line x1={X0} x2={X0} y1={row.y} y2={row.y + row.h} stroke={tk.divider} strokeWidth={1} />
            <CategoryIcon cat={row.cat} x={PADL} y={row.y + row.h / 2 - 7} size={14} color={categoryColor[row.cat]} />
            <text x={PADL + 19} y={row.y + row.h / 2 + 3.5} className={styles.laneLabel}>
              {t(CAT_LABEL[row.cat])}
            </text>
            {row.clusters.map((c) => {
              const cy = rowY(c.lvl);
              const color = categoryColor[c.cat];
              const hot = hotKey != null && c.events.some((e) => e.t.toLowerCase().includes(hotKey));
              const dimmed = hotKey != null && !hot;

              // ── single event ──
              if (!c.merged) {
                const p = c.events[0];
                const sel = p.id === selectedEventId;
                return (
                  <g key={c.key} className={styles.mark} onClick={() => openEvent(p.id)} opacity={dimmed ? 0.3 : 1}>
                    <rect x={c.boxL} y={cy - LEVEL_H / 2 + 1} width={c.boxR - c.boxL} height={LEVEL_H - 2} rx={4} className={sel ? styles.evtBoxSel : hot ? styles.evtBoxHot : styles.evtBox}>
                      <title>{`${p.t} · ${p.y.toFixed(1)} · ${CAT_LABEL[p.cat]}`}</title>
                    </rect>
                    <CategoryIcon cat={p.cat} x={c.cx - ICON / 2} y={cy - ICON / 2} size={ICON} color={color} />
                    <text x={c.right ? c.cx + DOT_GAP : c.cx - DOT_GAP} y={cy + 3.6} textAnchor={c.right ? "start" : "end"} className={styles.evtLabel}>
                      {p.t}
                    </text>
                  </g>
                );
              }

              // ── merged cluster cell (click to expand into its list) ──
              const isOpen = expanded.has(c.key);
              const selHere = c.events.some((e) => e.id === selectedEventId);
              const labW = c.label.length * CHAR_W;
              const labelX = c.right ? c.cx + DOT_GAP : c.cx - DOT_GAP;
              const badgeCx = c.right ? c.cx + DOT_GAP + labW + 9 : c.cx - DOT_GAP - labW - 9;
              const expLeft = c.cx > X0 + PLOT * 0.6; // expanded list flips leftward near the right edge (where future clusters sit)
              return (
                <g key={c.key} opacity={dimmed ? 0.35 : 1}>
                  <g className={styles.mark} onClick={() => toggleCluster(c.key)}>
                    <rect x={c.boxL} y={cy - LEVEL_H / 2 + 1} width={c.boxR - c.boxL} height={LEVEL_H - 2} rx={4} className={isOpen ? styles.evtBoxMergedOn : selHere ? styles.evtBoxSel : styles.evtBoxMerged}>
                      <title>{c.events.map((e) => e.t).join(", ")}</title>
                    </rect>
                    <CategoryIcon cat={c.cat} x={c.cx - ICON / 2} y={cy - ICON / 2} size={ICON} color={color} />
                    <text x={labelX} y={cy + 3.6} textAnchor={c.right ? "start" : "end"} className={styles.evtLabel}>
                      {c.label}
                    </text>
                    <rect x={badgeCx - 8} y={cy - 7} width={16} height={14} rx={7} className={styles.evtCountBg} />
                    <text x={badgeCx} y={cy + 3.4} textAnchor="middle" className={styles.evtCount}>
                      {c.events.length}
                    </text>
                  </g>
                  {isOpen && (
                    <g>
                      <line
                        x1={c.cx}
                        x2={c.cx}
                        y1={cy + LEVEL_H / 2 - 1}
                        y2={stackTop + (c.events.length - 1) * EXP_ITEM_H + EXP_ITEM_H / 2}
                        className={styles.expLine}
                      />
                      {c.events.map((ev, i) => {
                        const iy = stackTop + i * EXP_ITEM_H + EXP_ITEM_H / 2;
                        const esel = ev.id === selectedEventId;
                        const rectW = expLeft ? Math.min(300, c.cx - X0 + 5) : Math.min(300, X0 + PLOT - c.cx + 5);
                        const rectX = expLeft ? c.cx + 5 - rectW : c.cx - 5;
                        return (
                          <g key={ev.id} className={styles.mark} onClick={() => openEvent(ev.id)}>
                            <rect x={rectX} y={iy - EXP_ITEM_H / 2 + 1} width={rectW} height={EXP_ITEM_H - 2} rx={3} className={esel ? styles.evtBoxSel : styles.expRow} />
                            <circle cx={c.cx} cy={iy} r={3} fill={color} />
                            <text x={expLeft ? c.cx - 10 : c.cx + 10} y={iy + 3.4} textAnchor={expLeft ? "end" : "start"} className={styles.expLabel}>
                              {ev.t}
                              <tspan className={styles.expYear}> · {Math.floor(ev.y)}</tspan>
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  )}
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
