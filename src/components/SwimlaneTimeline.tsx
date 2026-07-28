import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type * as React from "react";
import { createPortal } from "react-dom";
import { useDashboard } from "../state/DashboardContext";
import type { ClinicalNote } from "../data/types";
import type { LaneKind, TimelineEvent } from "../timeline/model";
import {
  LANES,
  clusterByX,
  endMs,
  groupByAnalyte,
  groupByProblem,
  groupBySeries,
  labelFits,
  packRows,
  snapshotAt,
  sourceOf,
  type LaneDef,
  type ProblemGroup,
} from "../timeline/lanes";
import { timeToX, xToTime, ticksFor, YEAR, DAY, type Domain } from "../timeline/scale";
import { ageAt } from "../timeline/queries";
import { laneColor } from "../theme/tokens";
import { v as tokens } from "../theme/vars";
import { getTheme, setTheme } from "../theme/theme";
import { SnapshotPanel } from "./SnapshotPanel";
import { ComparePanel } from "./ComparePanel";
import { PrintView } from "./PrintView";
import { CommandPalette, type Command } from "./CommandPalette";
import styles from "./SwimlaneTimeline.module.css";

// ── Layout constants ──────────────────────────────────────────────────────────────────────────
const GUTTER = 168;
const AXIS_LABELS_H = 18;
const MS_H = 22; // milestone pin strip in the axis
const AXIS_TOTAL = AXIS_LABELS_H + MS_H;
const ROW_H = 20;
const BAR_H = 13;
const LAB_H = 46;
const LANE_GAP = 10;
const LANE_PAD = 3;
const HEADER_H = 18; // lane header strip (label row) sits above that lane's marks
const CULL_X = 140; // px margin: don't render marks this far outside the plot's left/right edge
const CULL_Y = 320; // px margin: don't render lanes this far outside the vertical scroll viewport
const LAB_DOT_GAP = 7; // min px between drawn lab/vital dots — thins overlapping points at dense zoom
const BRUSH_H = 46;
const DIA = 7; // diamond half-diagonal
const MIN_SPAN = 30 * DAY; // deepest zoom
const FUTURE_MAX = 10 * YEAR; // how far past "today" you can pan/scroll — the domain's right edge
const FUTURE_DEFAULT = 1.5 * YEAR; // how much future the default view / "All" / range presets show

type RangeId = "1Y" | "5Y" | "10Y" | "20Y" | "All";
const RANGES: { id: RangeId; years: number | null }[] = [
  { id: "1Y", years: 1 },
  { id: "5Y", years: 5 },
  { id: "10Y", years: 10 },
  { id: "20Y", years: 20 },
  { id: "All", years: null },
];

const fmtDate = (ms: number): string =>
  new Date(ms).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
const fmtYear = (ms: number): string => String(new Date(ms).getFullYear());

interface LaneBlock {
  lane: LaneDef;
  items: TimelineEvent[];
  y: number;
  height: number;
  collapsed: boolean;
  rowCount: number;
  placed: { item: TimelineEvent; row: number }[];
  analytes: [string, TimelineEvent[]][];
  seriesRows: [string, TimelineEvent[]][];
}

interface ProblemRow {
  group: ProblemGroup;
  y: number;
  childY: number;
  childRows: number;
  height: number;
}

export function SwimlaneTimeline() {
  const {
    patient,
    match,
    isFilterActive,
    selectedEventId,
    openEvent,
    closeEvent,
    timelineItems: items,
    today,
    encounters,
    addNote,
    patients,
    selectPatient,
  } = useDashboard();

  const birthMs = useMemo(() => new Date(patient.dob).getTime(), [patient.dob]);
  const full: Domain = useMemo(() => ({ start: birthMs, end: today + FUTURE_MAX }), [birthMs, today]);

  // Default view fits the actual record (earliest non-milestone mark → today) plus a little future,
  // so a 2-month sparse chart isn't a sliver lost in decades of pre-history, while a 25-year chart
  // still opens wide. "All" still spans birth → future.
  const dataStart = useMemo(() => {
    let m = Infinity;
    for (const it of items) if (it.kind !== "milestone" && it.start.getTime() < m) m = it.start.getTime();
    return Number.isFinite(m) ? m : birthMs;
  }, [items, birthMs]);
  const defaultView: Domain = useMemo(() => {
    const span = Math.max(90 * DAY, today - dataStart);
    return {
      start: Math.max(birthMs, dataStart - span * 0.04 - 15 * DAY),
      end: today + Math.min(FUTURE_DEFAULT, Math.max(120 * DAY, span * 0.4)),
    };
  }, [dataStart, today, birthMs]);

  const byKind = useMemo(() => {
    const m: Partial<Record<LaneKind, TimelineEvent[]>> = {};
    for (const it of items) {
      if (it.projection) continue; // future projections get dedicated rendering (Feature 1)
      (m[it.kind] ??= []).push(it);
    }
    return m;
  }, [items]);
  const milestones = byKind.milestone ?? [];

  // ── View domain (what the plot shows) ──────────────────────────────────────────────────────
  const [view, setView] = useState<Domain>(full);
  const [activeRange, setActiveRange] = useState<RangeId | null>(null);
  const [viewMode, setViewMode] = useState<"category" | "problem">(() => {
    const saved = typeof localStorage !== "undefined" ? localStorage.getItem("swimlane.viewMode") : null;
    return saved === "problem" ? "problem" : "category";
  });
  const [collapsed, setCollapsed] = useState<Partial<Record<LaneKind, boolean>>>({ routine: true });
  const [snapshotDate, setSnapshotDate] = useState<number | null>(null);
  const [compareDate, setCompareDate] = useState<number | null>(null);
  const [comparePick, setComparePick] = useState(false);
  const [hover, setHover] = useState<{ x: number; t: number } | null>(null);
  const [notePop, setNotePop] = useState<{ x: number; y?: number; note?: ClinicalNote; addAtMs?: number } | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [savedViews, setSavedViews] = useState<{ name: string; collapsed: Partial<Record<LaneKind, boolean>>; view: Domain }[]>([]);

  const viewRef = useRef(view);
  const rafRef = useRef(0);
  const nextViewRef = useRef<Domain | null>(null);
  // Keep viewRef live for pan accumulation + hover math, but don't clobber it mid-interaction
  // (while an rAF-batched view update is still in flight for this frame).
  if (!rafRef.current) viewRef.current = view;
  // Coalesce high-frequency pan/zoom (wheel bursts, drag) into a single setView per animation
  // frame, so a fast scroll doesn't trigger a dozen full re-renders of the plot in one frame.
  const scheduleView = useCallback((v: Domain) => {
    nextViewRef.current = v;
    viewRef.current = v;
    if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0;
        if (nextViewRef.current) setView(nextViewRef.current);
      });
    }
  }, []);
  useEffect(() => () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }, []);

  // Fit the view to the record when the PATIENT changes — not on every item tweak (e.g. adding a note).
  useEffect(() => {
    setView(defaultView);
    setActiveRange(null);
    setSnapshotDate(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient.id]);

  useEffect(() => {
    if (typeof localStorage !== "undefined") localStorage.setItem("swimlane.viewMode", viewMode);
  }, [viewMode]);

  // ── Measure the plot width so axis / plot / brush share one scale ───────────────────────────
  const plotRef = useRef<HTMLDivElement>(null);
  const [plotW, setPlotW] = useState(800);
  useEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => setPlotW(Math.max(120, entries[0].contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Vertical windowing: track which slice of the (tall) lane stack is scrolled into view, so
  // off-screen lanes can be skipped when rendering the plot.
  const bodyRef = useRef<HTMLDivElement>(null);
  const [vwin, setVwin] = useState({ top: 0, bottom: 100_000 });

  const xOf = useCallback((t: number) => timeToX(t, view, plotW), [view, plotW]);
  // Horizontal windowing: is a time roughly within the visible plot width (plus a margin)?
  const xVis = useCallback(
    (t: number) => {
      const x = timeToX(t, view, plotW);
      return x >= -CULL_X && x <= plotW + CULL_X;
    },
    [view, plotW],
  );
  const bxOf = useCallback((t: number) => timeToX(t, full, plotW), [full, plotW]); // brush (full domain)

  // ── Lane blocks (row counts + heights; scale-independent) ───────────────────────────────────
  const blocks = useMemo<LaneBlock[]>(() => {
    const out: LaneBlock[] = [];
    let y = 0;
    for (const lane of LANES) {
      const laneItems = byKind[lane.kind] ?? [];
      if (laneItems.length === 0) continue;
      const isCollapsed = !!collapsed[lane.kind];
      let rowCount = 1;
      let height = ROW_H;
      let placed: { item: TimelineEvent; row: number }[] = [];
      let analytes: [string, TimelineEvent[]][] = [];
      let seriesRows: [string, TimelineEvent[]][] = [];

      if (isCollapsed && lane.kind !== "routine") {
        rowCount = 1;
        height = ROW_H;
      } else if (lane.kind === "lab" || lane.kind === "vital") {
        analytes = [...groupByAnalyte(laneItems)].sort((a, b) => b[1].length - a[1].length);
        rowCount = analytes.length;
        height = rowCount * LAB_H;
      } else if (lane.kind === "routine") {
        if (isCollapsed) {
          rowCount = 1;
          height = ROW_H;
        } else {
          seriesRows = [...groupBySeries(laneItems)].sort((a, b) => b[1].length - a[1].length);
          rowCount = seriesRows.length;
          height = rowCount * ROW_H;
        }
      } else if (lane.kind === "procedure") {
        rowCount = 1;
        height = ROW_H;
      } else {
        // Bars: pack ONCE here (cached on the block) instead of re-packing every render/frame.
        const packed = packRows(laneItems, today);
        placed = packed.placed;
        rowCount = packed.rowCount;
        height = rowCount * ROW_H;
      }
      out.push({
        lane,
        items: laneItems,
        y,
        height: HEADER_H + height + LANE_PAD,
        collapsed: isCollapsed,
        rowCount,
        placed,
        analytes,
        seriesRows,
      });
      y += HEADER_H + height + LANE_PAD + LANE_GAP;
    }
    return out;
  }, [byKind, collapsed, today]);

  const projections = useMemo(() => items.filter((i) => i.projection), [items]);
  const blockByKind = useMemo(() => new Map(blocks.map((b) => [b.lane.kind, b] as const)), [blocks]);

  const problemGroups = useMemo(
    () => (viewMode === "problem" ? groupByProblem(items, today) : []),
    [viewMode, items, today],
  );
  const problemFallback = viewMode === "problem" && problemGroups.length === 0;

  const problemLayout = useMemo<ProblemRow[]>(() => {
    if (viewMode !== "problem" || problemFallback) return [];
    let y = 0;
    return problemGroups.map((group) => {
      const childRows = group.children.length ? packRows(group.children, today).rowCount : 0;
      const height = ROW_H + childRows * ROW_H + LANE_PAD;
      const row: ProblemRow = { group, y, childY: y + ROW_H, childRows, height };
      y += height + LANE_GAP;
      return row;
    });
  }, [viewMode, problemFallback, problemGroups, today]);

  const contentH = useMemo(() => {
    const rows = viewMode === "problem" && !problemFallback ? problemLayout : blocks;
    const last = rows[rows.length - 1];
    return last ? last.y + last.height + LANE_GAP : 60;
  }, [viewMode, problemFallback, problemLayout, blocks]);

  // Keep the visible-y window in sync with scrolling (rAF-throttled) and with content-height
  // changes (patient/mode switch), driving the vertical lane culling below.
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      setVwin({ top: el.scrollTop, bottom: el.scrollTop + el.clientHeight });
    };
    measure();
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [contentH]);

  // ── Interaction: matched-set (dim), selection highlight ─────────────────────────────────────
  const isMatched = useCallback(
    (e: TimelineEvent) => !isFilterActive || match.matchIds.has(sourceOf(e)?.id ?? e.id),
    [isFilterActive, match.matchIds],
  );
  const isSelected = useCallback(
    (e: TimelineEvent) => (sourceOf(e)?.id ?? e.id) === selectedEventId,
    [selectedEventId],
  );
  const openMark = useCallback(
    (e: TimelineEvent) => {
      setSnapshotDate(null);
      openEvent(sourceOf(e)?.id ?? e.id);
    },
    [openEvent],
  );

  // ── Range shortcuts + brush set the view ────────────────────────────────────────────────────
  const applyRange = (r: RangeId, years: number | null) => {
    setActiveRange(r);
    setView(
      years == null
        ? { start: birthMs, end: today + FUTURE_DEFAULT }
        : { start: Math.max(birthMs, today - years * YEAR), end: today + Math.min(FUTURE_DEFAULT, years * YEAR * 0.3) },
    );
  };

  const panZoom = useCallback(
    (kind: "pan" | "zoom", amount: number, anchorX?: number) => {
      const v = viewRef.current;
      const span = v.end - v.start;
      if (kind === "pan") {
        const dt = (amount / plotW) * span;
        let start = v.start + dt;
        let end = v.end + dt;
        if (start < full.start) (start = full.start), (end = start + span);
        if (end > full.end) (end = full.end), (start = end - span);
        scheduleView({ start: Math.max(full.start, start), end: Math.min(full.end, end) });
      } else {
        const anchorT = xToTime(anchorX ?? plotW / 2, v, plotW);
        const nextSpan = Math.min(full.end - full.start, Math.max(MIN_SPAN, span * amount));
        const ratio = (anchorT - v.start) / span;
        let start = anchorT - ratio * nextSpan;
        let end = start + nextSpan;
        if (start < full.start) (start = full.start), (end = start + nextSpan);
        if (end > full.end) (end = full.end), (start = end - nextSpan);
        scheduleView({ start, end });
      }
      setActiveRange(null);
    },
    [plotW, full, scheduleView],
  );

  // Wheel: plain vertical wheel scrolls the lanes up/down (native); ⌃/⌘-wheel zooms at the cursor;
  // Shift-wheel or a horizontal trackpad gesture pans left/right through time.
  useEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const rect = el.getBoundingClientRect();
        panZoom("zoom", e.deltaY > 0 ? 1.12 : 0.89, e.clientX - rect.left);
      } else if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault();
        panZoom("pan", e.deltaX || e.deltaY);
      }
      // otherwise let the vertical wheel scroll the lanes natively (don't preventDefault)
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [panZoom]);

  // Drag to pan; a click that doesn't move opens the "snapshot at date" panel. Pointer capture is
  // deferred until an actual horizontal drag begins, so a plain click still fires the mark's
  // onClick (capturing on pointerdown was swallowing note/mark clicks).
  const drag = useRef<{ x: number; moved: boolean; onMark: boolean; captured: boolean } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    const onMark = !!(e.target as Element).closest("[data-mark]");
    drag.current = { x: e.clientX, moved: false, onMark, captured: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const rect = plotRef.current?.getBoundingClientRect();
    if (rect) setHover({ x: e.clientX - rect.left, t: xToTime(e.clientX - rect.left, viewRef.current, plotW) });
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (d.moved || Math.abs(dx) > 3) {
      if (!d.captured) {
        plotRef.current?.setPointerCapture?.(e.pointerId);
        d.captured = true;
      }
      d.moved = true;
      d.x = e.clientX;
      panZoom("pan", -dx);
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (d?.captured) plotRef.current?.releasePointerCapture?.(e.pointerId);
    if (d && !d.moved && !d.onMark) {
      const rect = plotRef.current?.getBoundingClientRect();
      if (rect) {
        const t = xToTime(e.clientX - rect.left, viewRef.current, plotW);
        if (comparePick) {
          setCompareDate(t);
          setComparePick(false);
        } else {
          setSnapshotDate(t);
          setCompareDate(null);
          setComparePick(false);
          closeEvent();
        }
      }
    }
  };

  // Keyboard nav: ←/→ between marks in a lane, ↑/↓ change lane, [ / ] step chronologically,
  // Enter opens the detail, Esc closes panels (handled by the panels themselves).
  const onMarkKey = (e: React.KeyboardEvent, item: TimelineEvent) => {
    const el = e.currentTarget as SVGElement;
    const svg = el.closest("svg");
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openMark(item);
    } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const g = el.closest("[data-lane-group]");
      if (!g) return;
      const marks = [...g.querySelectorAll<SVGElement>('[data-mark="1"]')];
      marks[marks.indexOf(el) + (e.key === "ArrowRight" ? 1 : -1)]?.focus();
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      if (!svg) return;
      const g = el.closest("[data-lane-group]");
      const groups = [...svg.querySelectorAll("[data-lane-group]")].filter((x) => x.querySelector('[data-mark="1"]'));
      const gi = groups.indexOf(g as Element);
      groups[gi + (e.key === "ArrowDown" ? 1 : -1)]?.querySelector<SVGElement>('[data-mark="1"]')?.focus();
    } else if (e.key === "[" || e.key === "]") {
      e.preventDefault();
      if (!svg) return;
      const marks = [...svg.querySelectorAll<SVGElement>('[data-mark="1"]')].sort(
        (a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left,
      );
      marks[marks.indexOf(el) + (e.key === "]" ? 1 : -1)]?.focus();
    }
  };

  const toggleLane = (k: LaneKind) => setCollapsed((c) => ({ ...c, [k]: !c[k] }));

  // ⌘/Ctrl-K command palette.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const applySaved = (v: { collapsed: Partial<Record<LaneKind, boolean>>; view: Domain }) => {
    setCollapsed(v.collapsed);
    setView(v.view);
    setActiveRange(null);
  };

  const commands = useMemo<Command[]>(() => {
    const out: Command[] = [];
    for (const p of patients) out.push({ id: `pt-${p.id}`, section: "Go to patient", label: p.name, run: () => selectPatient(p.id) });
    out.push({ id: "vm-cat", section: "View", label: "Group by category", run: () => setViewMode("category") });
    out.push({ id: "vm-prob", section: "View", label: "Group by problem", run: () => setViewMode("problem") });
    for (const l of LANES) {
      if ((byKind[l.kind]?.length ?? 0) === 0) continue;
      out.push({
        id: `lane-${l.kind}`,
        section: "Toggle lane",
        label: `${collapsed[l.kind] ? "Show" : "Hide"} ${l.label}`,
        run: () => toggleLane(l.kind),
      });
    }
    out.push({
      id: "jump-year",
      section: "Navigate",
      label: "Jump to year…",
      run: () => {
        const y = window.prompt("Jump to year (e.g. 2015)");
        const yn = y ? parseInt(y, 10) : NaN;
        if (yn > 1900 && yn < 2100) {
          setView({
            start: Math.max(full.start, new Date(yn - 2, 0, 1).getTime()),
            end: Math.min(full.end, new Date(yn + 3, 0, 1).getTime()),
          });
          setActiveRange(null);
        }
      },
    });
    out.push({ id: "export", section: "Actions", label: "Export current range (print)", hint: "print", run: () => window.print() });
    out.push({ id: "theme", section: "Actions", label: "Toggle dark mode", run: () => setTheme(getTheme() === "dark" ? "light" : "dark") });
    out.push({
      id: "save-view",
      section: "Saved views",
      label: "Save current view…",
      run: () => {
        const name = window.prompt("Name this view (e.g. Diabetes only)");
        if (name) setSavedViews((v) => [...v, { name, collapsed: { ...collapsed }, view: { ...viewRef.current } }]);
      },
    });
    savedViews.forEach((v, i) => out.push({ id: `sv-${i}`, section: "Saved views", label: `Apply: ${v.name}`, run: () => applySaved(v) }));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patients, byKind, collapsed, savedViews]);

  const view0 = view; // for deps clarity in JSX closures
  const ticks = useMemo(() => ticksFor(view0), [view0]);
  const todayX = xOf(today);

  const markClass = (e: TimelineEvent) =>
    `${styles.mark} ${!isMatched(e) ? styles.dim : ""}`;

  // A tiny document icon = "this mark has attachments" (Feature 3 documents).
  const attachClip = (x: number, y: number, count: number) => (
    <g pointerEvents="none">
      <rect x={x - 3} y={y - 4} width={6} height={8} rx={1} fill={tokens.surface} stroke={tokens.ink} strokeWidth={0.8} />
      <line x1={x - 1.4} y1={y - 1.6} x2={x + 1.4} y2={y - 1.6} stroke={tokens.ink} strokeWidth={0.7} />
      <line x1={x - 1.4} y1={y + 0.4} x2={x + 1.4} y2={y + 0.4} stroke={tokens.ink} strokeWidth={0.7} />
      <title>{`${count} document${count > 1 ? "s" : ""}`}</title>
    </g>
  );

  // ── Render helpers for one bar / point / lab lane ───────────────────────────────────────────
  const renderBars = (b: LaneBlock, yBase: number) => {
    return b.placed.map(({ item, row }) => {
      const x1 = xOf(item.start.getTime());
      const x2 = xOf(endMs(item, today));
      if (x2 < -CULL_X || x1 > plotW + CULL_X) return null; // off-screen horizontally
      const w = Math.max(2, x2 - x1);
      const visW = Math.min(x2, plotW) - Math.max(x1, 0);
      const y = yBase + row * ROW_H + (ROW_H - BAR_H) / 2;
      if (y > vwin.bottom + CULL_Y || y + BAR_H < vwin.top - CULL_Y) return null; // bar row off-screen
      const sel = isSelected(item);
      const showLabel = labelFits(item.label, visW);
      const labelX = Math.max(x1 + 6, 4);
      // Future-region visual language: solid = happened, outlined = scheduled, red = overdue.
      const scheduled = item.status === "scheduled" || item.start.getTime() > today;
      const overdue = item.status === "overdue";
      const stroke = sel ? tokens.ink : overdue ? tokens.abnormal : scheduled ? b.lane.color : "none";
      const strokeW = sel ? 1.5 : overdue || scheduled ? 1.3 : 0;
      const ongoingMed = item.kind === "medication" && item.end === null && item.start.getTime() <= today;
      const rt = ongoingMed && item.refillThrough ? item.refillThrough.getTime() : null;
      return (
        <g key={item.id} className={markClass(item)}>
          {rt != null && rt > today && (
            <rect
              x={todayX}
              y={y + 1}
              width={Math.max(1, xOf(rt) - todayX)}
              height={BAR_H - 2}
              rx={2}
              fill={b.lane.color}
              opacity={0.26}
              pointerEvents="none"
            >
              <title>{`${item.label} — refills through ${fmtDate(rt)}`}</title>
            </rect>
          )}
          <rect
            data-mark="1"
            tabIndex={0}
            role="button"
            x={x1 + 0.5}
            y={y}
            width={w - 1}
            height={BAR_H}
            rx={3}
            fill={scheduled ? "none" : b.lane.color}
            stroke={stroke}
            strokeWidth={strokeW}
            strokeDasharray={scheduled ? "3 2" : undefined}
            aria-label={ariaFor(item)}
            onClick={() => openMark(item)}
            onKeyDown={(ev) => onMarkKey(ev, item)}
          >
            <title>{`${item.label} · ${fmtDate(item.start.getTime())}${item.end === null ? "–present" : item.end.getTime() === item.start.getTime() ? "" : "–" + fmtDate(item.end.getTime())}`}</title>
          </rect>
          {rt != null && rt <= today && (
            <circle cx={Math.min(x2, todayX)} cy={y + BAR_H / 2} r={3.2} fill={tokens.abnormal} pointerEvents="none">
              <title>{`Refill overdue since ${fmtDate(rt)}`}</title>
            </circle>
          )}
          {showLabel && (
            <text
              className={styles.barLabel}
              x={labelX}
              y={y + BAR_H / 2 + 0.5}
              style={scheduled ? { fill: b.lane.color } : undefined}
            >
              {item.label}
            </text>
          )}
          {item.attachments && item.attachments.length > 0 && attachClip(Math.min(x2, plotW) - 7, y + BAR_H / 2, item.attachments.length)}
        </g>
      );
    });
  };

  // Shared analyte-trend renderer, used by BOTH the Labs and Vitals lanes. When points carry a
  // second value (BP systolic/diastolic) it draws a shaded band between the two series instead of
  // a single line — the same treatment, not a fork.
  const renderLab = (b: LaneBlock, yBase: number) =>
    b.analytes.map(([key, pts], i) => {
      const rowY = yBase + i * LAB_H;
      if (rowY > vwin.bottom + CULL_Y || rowY + LAB_H < vwin.top - CULL_Y) return null; // analyte row off-screen
      const vals = pts.filter((p) => p.value != null);
      const band = vals.some((p) => p.value2 != null);
      const nums = vals.flatMap((p) =>
        [p.value!, p.value2, p.refLow, p.refHigh].filter((n): n is number => n != null),
      );
      const vmin = nums.length ? Math.min(...nums) : 0;
      const vmax = nums.length ? Math.max(...nums) : 1;
      const pad = (vmax - vmin) * 0.15 || 1;
      const lo = vmin - pad;
      const hi = vmax + pad;
      const yOf = (v: number) => rowY + LAB_H - 10 - ((v - lo) / (hi - lo)) * (LAB_H - 20);
      const ref = vals.find((p) => p.refLow != null || p.refHigh != null);
      const last = vals[vals.length - 1];
      const xy = (p: TimelineEvent, v: number) => `${xOf(p.start.getTime())},${yOf(v)}`;
      const sysLine = vals.map((p) => xy(p, p.value!)).join(" ");
      const diaLine = band ? vals.map((p) => xy(p, p.value2!)).join(" ") : "";
      const bandPoly = band
        ? sysLine + " " + [...vals].reverse().map((p) => xy(p, p.value2!)).join(" ")
        : "";
      return (
        <g key={key} data-lane-group>
          {!band && ref && (
            <rect
              x={0}
              y={yOf(ref.refHigh ?? hi)}
              width={plotW}
              height={Math.max(2, yOf(ref.refLow ?? lo) - yOf(ref.refHigh ?? hi))}
              fill={b.lane.color}
              opacity={0.1}
            />
          )}
          {band && vals.length >= 2 && <polygon points={bandPoly} fill={b.lane.color} opacity={0.16} />}
          {vals.length >= 2 && (
            <polyline points={sysLine} fill="none" stroke={b.lane.color} strokeWidth={band ? 1.3 : 1.5} opacity={0.85} />
          )}
          {band && vals.length >= 2 && (
            <polyline points={diaLine} fill="none" stroke={b.lane.color} strokeWidth={1.3} opacity={0.55} />
          )}
          {(() => {
            // LOD: the trend line always draws; thin out dots that would visually overlap at the
            // current zoom, but always keep abnormal / selected / latest points (important + clickable).
            let lastX = -1e9;
            return vals
              .filter((p) => xVis(p.start.getTime()))
              .map((p) => {
                const cx = xOf(p.start.getTime());
                const keep = p.abnormal || isSelected(p) || p === last || cx - lastX >= LAB_DOT_GAP;
                if (!keep) return null;
                lastX = cx;
                return (
                  <circle
                    key={p.id}
                    data-mark="1"
                    tabIndex={0}
                    role="button"
                    className={markClass(p)}
                    cx={cx}
                    cy={yOf(p.value!)}
                    r={isSelected(p) ? 4.5 : band ? 2.4 : 3.2}
                    fill={p.abnormal ? tokens.abnormal : b.lane.color}
                    stroke={isSelected(p) ? tokens.ink : tokens.surface}
                    strokeWidth={1}
                    aria-label={ariaFor(p)}
                    onClick={() => openMark(p)}
                    onKeyDown={(ev) => onMarkKey(ev, p)}
                  >
                    <title>{`${p.label}: ${p.value}${p.value2 != null ? "/" + p.value2 : ""}${p.unit ? " " + p.unit : ""}${p.abnormal ? " (abnormal)" : ""} · ${fmtDate(p.start.getTime())}`}</title>
                  </circle>
                );
              });
          })()}
          {band &&
            (() => {
              let lastX = -1e9;
              return vals
                .filter((p) => xVis(p.start.getTime()))
                .map((p) => {
                  const cx = xOf(p.start.getTime());
                  if (p !== last && cx - lastX < LAB_DOT_GAP) return null;
                  lastX = cx;
                  return (
                    <circle key={`d-${p.id}`} cx={cx} cy={yOf(p.value2!)} r={2.4} fill={b.lane.color} opacity={0.6} pointerEvents="none" />
                  );
                });
            })()}
          {last && (
            <text className={styles.analyteLast} x={Math.min(plotW - 2, xOf(last.start.getTime()) + 6)} y={yOf(last.value!) - 5}>
              {last.value}
              {last.value2 != null ? "/" + last.value2 : ""}
              {last.unit ? " " + last.unit : ""}
            </text>
          )}
        </g>
      );
    });

  const renderPoints = (pointItems: TimelineEvent[], yMid: number, shape: "diamond" | "tick", laneCol: string) => {
    const withX = pointItems.map((item) => ({ item, x: xOf(item.start.getTime()) }));
    const clusters = clusterByX(withX, 9);
    return clusters.map((c, i) => {
      if (c.x < -CULL_X || c.x > plotW + CULL_X) return null; // off-screen horizontally
      const single = c.items[0];
      const many = c.items.length > 1;
      const sel = c.items.some(isSelected);
      const dim = c.items.every((it) => !isMatched(it));
      const onAct = () => {
        if (many) {
          const ts = c.items.map((it) => it.start.getTime());
          const s = Math.min(...ts) - 30 * DAY;
          const e = Math.max(...ts) + 30 * DAY;
          setView({ start: Math.max(full.start, s), end: Math.min(full.end, e) });
          setActiveRange(null);
        } else openMark(single);
      };
      // Future-region styling for point marks: outlined = scheduled, red = overdue.
      const future = !many && (single.status === "scheduled" || single.start.getTime() > today);
      const overdue = !many && single.status === "overdue";
      const fillCol = overdue ? tokens.abnormal : future ? tokens.surface : laneCol;
      const strokeCol = sel ? tokens.ink : overdue ? tokens.abnormal : future ? laneCol : "none";
      const strokeW = sel ? 1.5 : future || overdue ? 1.3 : 0;
      const dash = future ? "2 2" : undefined;
      const common = {
        "data-mark": "1" as const,
        tabIndex: 0,
        role: "button",
        onClick: onAct,
        onKeyDown: (ev: React.KeyboardEvent) => onMarkKey(ev, single),
        "aria-label": many ? `${c.items.length} ${single.kind} marks near ${fmtDate(single.start.getTime())}` : ariaFor(single),
      };
      // A big transparent hit target (fills the row height) sits over a smaller visible glyph, so
      // procedure diamonds / routine ticks are easy to click without drawing them visually heavy.
      const hitW = shape === "diamond" ? 22 : 15;
      return (
        <g key={i} className={dim ? styles.dim : undefined}>
          {shape === "diamond" ? (
            <path
              pointerEvents="none"
              d={`M ${c.x} ${yMid - DIA} L ${c.x + DIA} ${yMid} L ${c.x} ${yMid + DIA} L ${c.x - DIA} ${yMid} Z`}
              fill={fillCol}
              stroke={strokeCol}
              strokeWidth={strokeW}
              strokeDasharray={dash}
            />
          ) : (
            <rect
              pointerEvents="none"
              x={c.x - 1.75}
              y={yMid - 7.5}
              width={3.5}
              height={15}
              rx={1.75}
              fill={fillCol}
              stroke={strokeCol}
              strokeWidth={overdue || future ? 1 : sel ? 1 : 0}
            />
          )}
          {many && (
            <text className={styles.clusterCount} x={c.x} y={yMid - DIA - 3} pointerEvents="none">
              {c.items.length}
            </text>
          )}
          {!many && single.attachments && single.attachments.length > 0 && attachClip(c.x + DIA + 5, yMid, single.attachments.length)}
          <rect
            {...common}
            className={`${styles.mark} ${styles.hit}`}
            x={c.x - hitW / 2}
            y={yMid - ROW_H / 2 + 1}
            width={hitW}
            height={ROW_H - 2}
            rx={3}
            fill="transparent"
          >
            <title>{titleForCluster(c.items)}</title>
          </rect>
        </g>
      );
    });
  };

  // Notes lane: labelled note-card markers with a big hit target; click opens the note popover.
  const renderNotes = (noteItems: TimelineEvent[], yMid: number) => {
    const clusters = clusterByX(noteItems.map((item) => ({ item, x: xOf(item.start.getTime()) })), 22);
    const W = 16;
    const H = 17;
    return clusters.map((c, i) => {
      if (c.x < -CULL_X || c.x > plotW + CULL_X) return null; // off-screen horizontally
      const single = c.items[0];
      const note = single.detail?.note as ClinicalNote | undefined;
      const many = c.items.length > 1;
      const label = many ? `${c.items.length} notes` : single.label;
      const dim = c.items.every((it) => !isMatched(it));
      const sel = c.items.some(isSelected);
      const left = c.x - W / 2;
      const top = yMid - H / 2;
      const open = () => {
        if (many) {
          const ts = c.items.map((it) => it.start.getTime());
          setView({ start: Math.max(full.start, Math.min(...ts) - 60 * DAY), end: Math.min(full.end, Math.max(...ts) + 60 * DAY) });
          setActiveRange(null);
        } else if (note) {
          setNotePop({ x: c.x, y: yMid, note });
        }
      };
      return (
        <g key={i} className={`${styles.mark} ${dim ? styles.dim : ""}`}>
          {/* note card icon (bigger, clearly a note) */}
          <g pointerEvents="none">
            <rect x={left} y={top} width={W} height={H} rx={2.5} fill={tokens.surface} stroke={laneColor.note} strokeWidth={sel ? 2 : 1.4} />
            <path d={`M ${left + W - 5} ${top} L ${left + W} ${top + 5} L ${left + W - 5} ${top + 5} Z`} fill={laneColor.note} opacity={0.55} />
            <line x1={left + 3.5} y1={yMid - 2} x2={left + W - 3.5} y2={yMid - 2} stroke={laneColor.note} strokeWidth={1} opacity={0.75} />
            <line x1={left + 3.5} y1={yMid + 1.5} x2={left + W - 4} y2={yMid + 1.5} stroke={laneColor.note} strokeWidth={1} opacity={0.75} />
            <line x1={left + 3.5} y1={yMid + 5} x2={left + W - 6} y2={yMid + 5} stroke={laneColor.note} strokeWidth={1} opacity={0.75} />
          </g>
          <text className={styles.noteLabel} x={c.x + W / 2 + 5} y={yMid + 3.5}>
            {label}
          </text>
          {/* large transparent hit target covering icon + label */}
          <rect
            data-mark="1"
            tabIndex={0}
            role="button"
            x={left - 4}
            y={top - 3}
            width={W + 12 + label.length * 6}
            height={H + 6}
            rx={3}
            fill="transparent"
            style={{ cursor: "pointer" }}
            aria-label={many ? `${c.items.length} notes near ${fmtDate(single.start.getTime())}` : `Note by ${single.label}, ${fmtDate(single.start.getTime())} — open`}
            onClick={open}
            onKeyDown={(ev) => {
              if (ev.key === "Enter" || ev.key === " ") {
                ev.preventDefault();
                open();
              }
            }}
          >
            <title>{note ? `${note.author}: ${note.body}` : "Notes"}</title>
          </rect>
        </g>
      );
    });
  };

  // ── Gutter labels ───────────────────────────────────────────────────────────────────────────
  const gutterLabels = blocks.map((b) => (
    <div key={b.lane.kind}>
      <button
        type="button"
        className={`${styles.laneHeader} ${b.collapsed ? "" : styles.laneHeaderOpen}`}
        style={{ top: b.y, height: HEADER_H }}
        onClick={() => toggleLane(b.lane.kind)}
        aria-label={`${b.collapsed ? "Expand" : "Collapse"} ${b.lane.label} lane`}
        aria-expanded={!b.collapsed}
        title={`${b.collapsed ? "Show" : "Hide"} ${b.lane.label}`}
      >
        <span className={`${styles.chevron} ${b.collapsed ? "" : styles.chevronOpen}`} aria-hidden />
        <span className={styles.laneSwatch} style={swatchStyle(b.lane)} />
        <span className={styles.laneName}>{b.lane.label}</span>
        <span className={styles.laneCount}>{b.items.length}</span>
      </button>
      {b.lane.kind === "note" && (
        <button
          type="button"
          className={styles.addNote}
          style={{ top: b.y + (HEADER_H - 18) / 2 }}
          onClick={() => setNotePop({ x: plotW / 2, y: b.y + HEADER_H + ROW_H / 2, addAtMs: (view.start + view.end) / 2 })}
          aria-label="Add a note at this date"
          title="Add note"
        >
          +
        </button>
      )}
      {!b.collapsed &&
        b.lane.kind === "lab" &&
        b.analytes.map(([key, pts], i) => (
          <div className={styles.subLabel} key={key} style={{ top: b.y + HEADER_H + i * LAB_H + 2, height: 14 }}>
            {pts[0].label}
          </div>
        ))}
      {!b.collapsed &&
        b.lane.kind === "routine" &&
        b.seriesRows.map(([key, pts], i) => (
          <div className={styles.subLabel} key={key} style={{ top: b.y + HEADER_H + i * ROW_H + 3, height: 14 }}>
            {pts[0].label} ×{pts.length}
          </div>
        ))}
      {b.collapsed && b.lane.kind === "routine" && (
        <div className={styles.subLabel} style={{ top: b.y + HEADER_H + 3, height: 12 }}>
          {routineBadge(b.items)}
        </div>
      )}
    </div>
  ));

  // Gutter labels for the by-problem view: one problem name per group.
  const problemGutter = problemLayout.map((r) => (
    <div
      key={r.group.problem?.id ?? "other"}
      className={styles.laneLabel}
      style={{ top: r.y, height: ROW_H }}
      title={r.group.problem?.label ?? "Other / unlinked"}
    >
      <span className={styles.laneSwatch} style={{ background: r.group.problem ? laneColor.problem : laneColor.routine, borderRadius: 2 }} />
      <span className={styles.laneName}>{r.group.problem?.label ?? "Other / unlinked"}</span>
      <span className={styles.laneCount}>{r.group.children.length}</span>
    </div>
  ));

  // ── Render ──────────────────────────────────────────────────────────────────────────────────
  return (
    <div className={styles.timeline}>
      <div className={styles.head}>
        <div className={styles.title}>{patient.name}</div>
        <div className={styles.spacer} />
        <div className={styles.group} role="group" aria-label="Grouping">
          {(["category", "problem"] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={viewMode === m ? styles.btnOn : styles.btn}
              aria-pressed={viewMode === m}
              onClick={() => setViewMode(m)}
            >
              {m === "category" ? "By category" : "By problem"}
            </button>
          ))}
        </div>
        <div className={styles.group} role="group" aria-label="Time range">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              className={activeRange === r.id ? styles.btnOn : styles.btn}
              aria-pressed={activeRange === r.id}
              onClick={() => applyRange(r.id, r.years)}
            >
              {r.id}
            </button>
          ))}
        </div>
        <span className={styles.hint}>wheel scrolls · drag pans · ⌃zoom · click a date</span>
        <button
          type="button"
          className={styles.exportBtn}
          onClick={() => window.print()}
          title="Export the current range as a printable page"
        >
          Export
        </button>
      </div>

      {/* Axis + milestone pins (pinned) */}
      <div className={styles.axisRow}>
        <div className={styles.corner} style={{ width: GUTTER }}>
          {fmtYear(view.start)}–{fmtYear(view.end)}
        </div>
        <svg className={styles.axisSvg} width={plotW} height={AXIS_TOTAL}>
          {ticks.map((tk) => (
            <text key={tk.t} x={xOf(tk.t)} y={AXIS_LABELS_H - 5} fill={tokens.textFaint} fontSize={10} fontFamily="var(--mono)" textAnchor="middle">
              {tk.label}
            </text>
          ))}
          <line x1={0} x2={plotW} y1={AXIS_LABELS_H} y2={AXIS_LABELS_H} stroke={tokens.border} strokeWidth={0.5} />
          {milestones.map((m) => {
            const x = xOf(m.start.getTime());
            return (
              <path
                key={m.id}
                data-mark="1"
                tabIndex={0}
                role="button"
                className={markClass(m)}
                d={`M ${x} ${AXIS_LABELS_H + 3} L ${x + 4} ${AXIS_LABELS_H + 10} L ${x} ${AXIS_LABELS_H + 17} L ${x - 4} ${AXIS_LABELS_H + 10} Z`}
                fill={laneColor.milestone}
                stroke={isSelected(m) ? tokens.ink : "none"}
                strokeWidth={isSelected(m) ? 1.5 : 0}
                aria-label={ariaFor(m)}
                onClick={() => openMark(m)}
                onKeyDown={(ev) => onMarkKey(ev, m)}
              >
                <title>{`${m.label} · ${fmtDate(m.start.getTime())}`}</title>
              </path>
            );
          })}
          {todayX >= 0 && todayX <= plotW && (
            <line x1={todayX} x2={todayX} y1={0} y2={AXIS_TOTAL} stroke={tokens.abnormal} strokeWidth={1} strokeDasharray="3 3" opacity={0.7} />
          )}
        </svg>
      </div>

      {/* Scrolling body: gutter + plot */}
      <div className={styles.body} ref={bodyRef}>
        <div className={styles.bodyInner} style={{ minHeight: contentH + LANE_GAP }}>
          <div className={styles.gutter} style={{ width: GUTTER, height: contentH + LANE_GAP }}>
            {viewMode === "problem" && !problemFallback ? problemGutter : gutterLabels}
          </div>
          <div
            className={styles.plot}
            ref={plotRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={() => setHover(null)}
          >
            <svg className={styles.plotSvg} width={plotW} height={contentH + LANE_GAP}>
              <defs>
                <pattern id="sw-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1={0} y1={0} x2={0} y2={6} stroke={tokens.textFaint} strokeWidth={1.4} opacity={0.5} />
                </pattern>
                <pattern id="sw-hatch-danger" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1={0} y1={0} x2={0} y2={6} stroke={tokens.abnormal} strokeWidth={1.6} opacity={0.55} />
                </pattern>
              </defs>
              {/* the future region — everything right of "today" gets a faint tint */}
              {todayX < plotW && (
                <rect
                  x={Math.max(0, todayX)}
                  y={0}
                  width={plotW - Math.max(0, todayX)}
                  height={contentH}
                  fill={tokens.inset}
                  opacity={0.7}
                  pointerEvents="none"
                />
              )}
              {/* encounter bands — faint full-height context for admissions / ED visits */}
              {encounters
                .filter((en) => en.kind !== "office")
                .map((en) => {
                  const a = xOf(new Date(en.start).getTime());
                  const bx = xOf(new Date(en.end).getTime());
                  const col = en.kind === "ed" ? tokens.warn : tokens.danger;
                  return (
                    <g key={en.id} pointerEvents="none">
                      <rect x={a} y={0} width={Math.max(2.5, bx - a)} height={contentH} fill={col} opacity={0.07} />
                      <rect x={a} y={0} width={0.75} height={contentH} fill={col} opacity={0.35} />
                      <text x={a + 4} y={11} fontSize={8} fontFamily="var(--mono)" fill={col} opacity={0.8}>
                        {en.kind === "ed" ? "ED" : "Admit"}
                      </text>
                    </g>
                  );
                })}
              {/* gridlines — a light-grey vertical rule at every axis tick; year lines a touch stronger */}
              {ticks.map((tk) => (
                <line
                  key={tk.t}
                  x1={Math.round(xOf(tk.t)) + 0.5}
                  x2={Math.round(xOf(tk.t)) + 0.5}
                  y1={0}
                  y2={contentH}
                  stroke={tokens.border}
                  strokeWidth={1}
                  opacity={tk.major ? 0.9 : 0.5}
                  shapeRendering="crispEdges"
                />
              ))}
              {/* today */}
              {todayX >= 0 && todayX <= plotW && (
                <line x1={todayX} x2={todayX} y1={0} y2={contentH} stroke={tokens.abnormal} strokeWidth={1} strokeDasharray="3 3" opacity={0.6} />
              )}
              {/* pinned snapshot (A) + compare (B) date markers */}
              {snapshotDate != null && xOf(snapshotDate) >= 0 && xOf(snapshotDate) <= plotW && (
                <line x1={xOf(snapshotDate)} x2={xOf(snapshotDate)} y1={0} y2={contentH} stroke={tokens.primary} strokeWidth={1.5} opacity={0.7} />
              )}
              {compareDate != null && xOf(compareDate) >= 0 && xOf(compareDate) <= plotW && (
                <line x1={xOf(compareDate)} x2={xOf(compareDate)} y1={0} y2={contentH} stroke={tokens.accent} strokeWidth={1.5} strokeDasharray="4 2" opacity={0.85} />
              )}

              {viewMode === "problem" && !problemFallback
                ? renderProblemMode()
                : blocks.map((b) => {
                    const yBase = b.y + HEADER_H;
                    if (b.collapsed && b.lane.kind !== "routine") return null;
                    if (b.y > vwin.bottom + CULL_Y || b.y + b.height < vwin.top - CULL_Y) return null; // off-screen vertically
                    return (
                      <g key={b.lane.kind} data-lane-group>
                        {b.lane.shape === "bar" && renderBars(b, yBase)}
                        {b.lane.shape === "line" && renderLab(b, yBase)}
                        {b.lane.shape === "diamond" && renderPoints(b.items, yBase + ROW_H / 2, "diamond", b.lane.color)}
                        {b.lane.shape === "tick" &&
                          (b.collapsed
                            ? renderPoints(b.items, yBase + ROW_H / 2, "tick", b.lane.color)
                            : b.seriesRows.map(([key, pts], i) => (
                                <g key={key}>{renderPoints(pts, yBase + i * ROW_H + ROW_H / 2, "tick", b.lane.color)}</g>
                              )))}
                        {b.lane.shape === "note" && renderNotes(b.items, yBase + ROW_H / 2)}
                      </g>
                    );
                  })}

              {/* projected screening / monitoring intervals (Feature 1): hatched, danger if overdue */}
              {(viewMode === "category" || problemFallback) &&
                projections.map((p) => {
                  const b = blockByKind.get(p.kind);
                  if (!b || (collapsed[p.kind] && p.kind !== "routine")) return null;
                  const due = p.dueDate ? p.dueDate.getTime() : endMs(p, today);
                  const overdue = p.status === "overdue";
                  const a = xOf(Math.min(today, due));
                  const bx = xOf(Math.max(today, due));
                  const yy = b.y + HEADER_H + (ROW_H - BAR_H) / 2;
                  return (
                    <rect
                      key={p.id}
                      data-mark="1"
                      tabIndex={0}
                      role="button"
                      className={styles.mark}
                      x={a}
                      y={yy}
                      width={Math.max(4, bx - a)}
                      height={BAR_H}
                      rx={2}
                      fill={overdue ? "url(#sw-hatch-danger)" : "url(#sw-hatch)"}
                      stroke={overdue ? tokens.abnormal : b.lane.color}
                      strokeWidth={1}
                      strokeDasharray="2 2"
                      opacity={0.9}
                      aria-label={ariaFor(p)}
                      onClick={() => openMark(p)}
                      onKeyDown={(ev) => onMarkKey(ev, p)}
                    >
                      <title>{`${p.label} — ${overdue ? "overdue" : "due"}${p.dueDate ? " " + fmtDate(p.dueDate.getTime()) : ""}`}</title>
                    </rect>
                  );
                })}
            </svg>

            <div className={styles.legend} aria-hidden>
              <span>
                <i className={styles.lgSolid} />
                done
              </span>
              <span>
                <i className={styles.lgOutline} />
                scheduled
              </span>
              <span>
                <i className={styles.lgHatch} />
                projected
              </span>
              <span>
                <i className={styles.lgOverdue} />
                overdue
              </span>
            </div>

            {notePop && (
              <NotePopover
                pop={notePop}
                plotW={plotW}
                onClose={() => setNotePop(null)}
                onAdd={(author, body) => {
                  if (notePop.addAtMs != null) {
                    const d = new Date(notePop.addAtMs);
                    const isoDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
                    addNote({ date: isoDate, author, body });
                  }
                  setNotePop(null);
                }}
              />
            )}

            {hover && (
              <>
                <div className={styles.crosshair} style={{ left: hover.x }} />
                <div className={styles.readout} style={{ left: hover.x }}>
                  {fmtDate(hover.t)}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Context brush */}
      <div className={styles.brushRow}>
        <div className={styles.corner} style={{ width: GUTTER }}>overview</div>
        <BrushStrip full={full} view={view} plotW={plotW} bxOf={bxOf} items={items} onChange={(v) => { setView(v); setActiveRange(null); }} />
      </div>

      {items.length === 0 && <div className={styles.empty}>No events for this patient.</div>}

      {compareDate != null && snapshotDate != null ? (
        <ComparePanel
          a={snapshotAt(items, snapshotDate, today)}
          b={snapshotAt(items, compareDate, today)}
          onClose={() => {
            setCompareDate(null);
            setComparePick(false);
            setSnapshotDate(null);
          }}
        />
      ) : (
        <SnapshotPanel
          open={snapshotDate != null}
          snapshot={snapshotDate != null ? snapshotAt(items, snapshotDate, today) : null}
          age={snapshotDate != null ? ageAt(patient.dob, snapshotDate) : null}
          onClose={() => setSnapshotDate(null)}
          onOpen={(e) => openMark(e)}
          onCompare={() => setComparePick(true)}
        />
      )}

      {typeof document !== "undefined" &&
        createPortal(<PrintView patient={patient} items={items} view={view} today={today} />, document.body)}

      {paletteOpen && <CommandPalette commands={commands} onClose={() => setPaletteOpen(false)} />}
    </div>
  );

  // ── By-problem mode (nested; heuristic body-region + time associations) ──────────────────────
  function renderProblemMode() {
    const out: React.ReactNode[] = [];
    for (const r of problemLayout) {
      const g = r.group;
      const label = g.problem?.label ?? "Other / unlinked";
      if (g.problem) {
        const x1 = xOf(g.problem.start.getTime());
        const x2 = xOf(endMs(g.problem, today));
        out.push(
          <g key={`p-${g.problem.id}`} data-lane-group>
            <rect
              data-mark="1"
              tabIndex={0}
              role="button"
              className={markClass(g.problem)}
              x={x1 + 0.5}
              y={r.y + (ROW_H - BAR_H) / 2}
              width={Math.max(2, x2 - x1) - 1}
              height={BAR_H}
              rx={3}
              fill={laneColor.problem}
              stroke={isSelected(g.problem) ? tokens.ink : "none"}
              strokeWidth={isSelected(g.problem) ? 1.5 : 0}
              aria-label={ariaFor(g.problem)}
              onClick={() => openMark(g.problem!)}
              onKeyDown={(ev) => onMarkKey(ev, g.problem!)}
            >
              <title>{`${label} · ${fmtDate(g.problem.start.getTime())}`}</title>
            </rect>
            {labelFits(label, Math.min(x2, plotW) - Math.max(x1, 0)) && (
              <text className={styles.barLabel} x={Math.max(x1 + 6, 4)} y={r.y + ROW_H / 2 + 0.5}>
                {label}
              </text>
            )}
          </g>,
        );
      }
      const { placed } = packRows(g.children, today);
      out.push(
        <g key={`c-${g.problem?.id ?? "other"}`} data-lane-group>
          {placed.map(({ item, row }) => {
            const cy = r.childY + row * ROW_H + ROW_H / 2;
            const laneCol = laneColor[item.kind as keyof typeof laneColor] ?? laneColor.routine;
            if (item.end && item.end.getTime() !== item.start.getTime()) {
              const x1 = xOf(item.start.getTime());
              const x2 = xOf(endMs(item, today));
              return (
                <g key={item.id}>
                  <rect
                    data-mark="1"
                    tabIndex={0}
                    role="button"
                    className={markClass(item)}
                    x={x1 + 0.5}
                    y={cy - BAR_H / 2}
                    width={Math.max(2, x2 - x1) - 1}
                    height={BAR_H}
                    rx={3}
                    fill={laneCol}
                    aria-label={ariaFor(item)}
                    onClick={() => openMark(item)}
                    onKeyDown={(ev) => onMarkKey(ev, item)}
                  >
                    <title>{item.label}</title>
                  </rect>
                  {labelFits(item.label, Math.min(x2, plotW) - Math.max(x1, 0)) && (
                    <text className={styles.barLabel} x={Math.max(x1 + 6, 4)} y={cy + 0.5}>
                      {item.label}
                    </text>
                  )}
                </g>
              );
            }
            const x = xOf(item.start.getTime());
            return (
              <circle
                key={item.id}
                data-mark="1"
                tabIndex={0}
                role="button"
                className={markClass(item)}
                cx={x}
                cy={cy}
                r={item.abnormal ? 3.5 : 3}
                fill={item.abnormal ? tokens.abnormal : laneCol}
                aria-label={ariaFor(item)}
                onClick={() => openMark(item)}
                onKeyDown={(ev) => onMarkKey(ev, item)}
              >
                <title>{item.label}</title>
              </circle>
            );
          })}
        </g>,
      );
    }
    return out;
  }
}

// ── Note popover: view an existing note, or write one on the timeline ───────────────────────────
function NotePopover({
  pop,
  plotW,
  onClose,
  onAdd,
}: {
  pop: { x: number; y?: number; note?: ClinicalNote; addAtMs?: number };
  plotW: number;
  onClose: () => void;
  onAdd: (author: string, body: string) => void;
}) {
  const [author, setAuthor] = useState("Dr. Reed");
  const [body, setBody] = useState("");
  const left = Math.max(8, Math.min(pop.x - 132, plotW - 272));
  const top = pop.y != null ? Math.max(10, pop.y - 176) : 56;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className={styles.notePop} style={{ left, top }} role="dialog" aria-label={pop.note ? "Note" : "Add note"}>
      {pop.note ? (
        <>
          <div className={styles.notePopHead}>
            <span>{pop.note.author}</span>
            <button type="button" onClick={onClose} aria-label="Close note">
              ×
            </button>
          </div>
          <div className={styles.notePopDate}>{fmtDate(new Date(pop.note.date).getTime())}</div>
          <p className={styles.notePopBody}>{pop.note.body}</p>
        </>
      ) : (
        <>
          <div className={styles.notePopHead}>
            <span>Add note · {pop.addAtMs != null ? fmtDate(pop.addAtMs) : ""}</span>
            <button type="button" onClick={onClose} aria-label="Cancel">
              ×
            </button>
          </div>
          <input
            className={styles.noteInput}
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            aria-label="Author"
            placeholder="Author"
          />
          <textarea
            className={styles.noteArea}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            aria-label="Note text"
            placeholder="Write a note…"
            autoFocus
          />
          <div className={styles.noteActions}>
            <button type="button" className={styles.noteCancel} onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className={styles.noteSave}
              disabled={!body.trim()}
              onClick={() => onAdd(author.trim() || "Clinician", body.trim())}
            >
              Save
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// ── Small pure helpers ─────────────────────────────────────────────────────────────────────────
function ariaFor(e: TimelineEvent): string {
  const when =
    e.end === null
      ? `${fmtDate(e.start.getTime())} to present`
      : e.end.getTime() === e.start.getTime()
        ? fmtDate(e.start.getTime())
        : `${fmtDate(e.start.getTime())} to ${fmtDate(e.end.getTime())}`;
  const val = e.value != null ? `, ${e.value}${e.unit ? " " + e.unit : ""}${e.abnormal ? " abnormal" : ""}` : "";
  return `${e.label}, ${e.kind}${val}, ${when}`;
}

function titleForCluster(items: TimelineEvent[]): string {
  if (items.length === 1) return `${items[0].label} · ${fmtDate(items[0].start.getTime())}`;
  return `${items.length} marks: ${items.map((i) => fmtYear(i.start.getTime())).join(", ")}`;
}

function routineBadge(items: TimelineEvent[]): string {
  const groups = groupBySeries(items);
  return [...groups]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 2)
    .map(([, pts]) => `${pts[0].label} ×${pts.length}`)
    .join(" · ");
}

function swatchStyle(lane: LaneDef): React.CSSProperties {
  if (lane.shape === "line") return { background: "transparent", borderTop: `2px solid ${lane.color}`, height: 2, alignSelf: "center" };
  if (lane.shape === "diamond") return { background: lane.color, transform: "rotate(45deg)", width: 7, height: 7 };
  if (lane.shape === "tick") return { background: lane.color, width: 3, height: 9 };
  return { background: lane.color, borderRadius: 2 };
}

// ── Context brush strip ─────────────────────────────────────────────────────────────────────────
function BrushStrip({
  full,
  view,
  plotW,
  bxOf,
  items,
  onChange,
}: {
  full: Domain;
  view: Domain;
  plotW: number;
  bxOf: (t: number) => number;
  items: TimelineEvent[];
  onChange: (v: Domain) => void;
}) {
  const x1 = bxOf(view.start);
  const x2 = bxOf(view.end);
  const drag = useRef<{ mode: "move" | "l" | "r"; startX: number; v: Domain } | null>(null);
  const span = full.end - full.start;

  const onDown = (mode: "move" | "l" | "r") => (e: React.PointerEvent) => {
    e.stopPropagation();
    drag.current = { mode, startX: e.clientX, v: view };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dt = ((e.clientX - d.startX) / plotW) * span;
    let s = d.v.start;
    let en = d.v.end;
    if (d.mode === "move") {
      s += dt;
      en += dt;
      if (s < full.start) (s = full.start), (en = s + (d.v.end - d.v.start));
      if (en > full.end) (en = full.end), (s = en - (d.v.end - d.v.start));
    } else if (d.mode === "l") s = Math.min(en - MIN_SPAN, Math.max(full.start, s + dt));
    else en = Math.max(s + MIN_SPAN, Math.min(full.end, en + dt));
    onChange({ start: s, end: en });
  };
  const onUp = () => (drag.current = null);

  // The full-range overview marks depend only on the data, not the view — memoize them so a pan
  // (which only moves the window rect) doesn't redraw all ~N item marks every single frame.
  const backdrop = useMemo(
    () =>
      items.map((it, i) => {
        const a = bxOf(it.start.getTime());
        const isBar = it.end && it.end.getTime() !== it.start.getTime();
        const b = it.end === null ? bxOf(full.end) : isBar ? bxOf(it.end.getTime()) : a;
        const y = 6 + (i % 5) * 3;
        return isBar || it.end === null ? (
          <line key={i} x1={a} x2={Math.max(a + 1, b)} y1={y} y2={y} stroke={tokens.borderStrong} strokeWidth={1} opacity={0.5} />
        ) : (
          <circle key={i} cx={a} cy={y} r={0.9} fill={tokens.textFaint} opacity={0.6} />
        );
      }),
    [items, full, bxOf],
  );

  return (
    <svg
      width={plotW}
      height={BRUSH_H}
      style={{ display: "block", touchAction: "none" }}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerLeave={onUp}
    >
      {/* faint full-range overview (memoized as `backdrop` — doesn't redraw on pan) */}
      {backdrop}
      <rect x={0} y={0} width={plotW} height={BRUSH_H} fill="none" />
      {/* dim outside the window */}
      <rect x={0} y={0} width={Math.max(0, x1)} height={BRUSH_H} fill={tokens.bg} opacity={0.55} />
      <rect x={x2} y={0} width={Math.max(0, plotW - x2)} height={BRUSH_H} fill={tokens.bg} opacity={0.55} />
      {/* window */}
      <rect
        x={x1}
        y={0.5}
        width={Math.max(2, x2 - x1)}
        height={BRUSH_H - 1}
        fill={tokens.primary}
        opacity={0.08}
        stroke={tokens.primary}
        strokeWidth={1}
        style={{ cursor: "grab" }}
        onPointerDown={onDown("move")}
      />
      <rect x={x1 - 3} y={0} width={6} height={BRUSH_H} fill="transparent" style={{ cursor: "ew-resize" }} onPointerDown={onDown("l")} />
      <rect x={x2 - 3} y={0} width={6} height={BRUSH_H} fill="transparent" style={{ cursor: "ew-resize" }} onPointerDown={onDown("r")} />
    </svg>
  );
}
