import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useDashboard } from "../state/DashboardContext";
import { CATEGORY_META } from "../data/categories";
import { eventSpanFor } from "../data/derive";
import { YEAR } from "../timeline/scale";
import styles from "./VerticalTimeline.module.css";

/**
 * TWO vertical timelines on one shared time scale (top=birth -> bottom=today), so they read
 * against each other. LEFT = one-off events (vaccines, labs, procedures, visits, imaging,
 * milestones) as dated cards on a spine. RIGHT = durations (conditions / medications /
 * treatments) as labelled bars showing how long each lasted (running to "now" if ongoing).
 * Years run down the middle. One scroll + zoom drives both. Hover a row to highlight it.
 */

const PAD_TOP = 30;
const PAD_BOT = 48;
const CARD_H = 46;
const CARD_GAP = 8;
const NODE_GAP = 14; // event spine -> card
const BAR_W = 11;
const DUR_LABEL_W = 214; // compact duration label card
const LABEL_GAP = 8; // duration label -> its bar
const MID_GAP = 30; // half-gap at the centre (year ruler between the two spines)
const MIN_BAR_DAYS = 14;
const MAX_PX = 560;
const DEFAULT_SPAN_YEARS = 22;
const DETAIL_PX = 20; // below this px/year, cards fade out -> a clean dots + bars overview

type TfId = "1Y" | "5Y" | "10Y" | "20Y" | "ALL";
const TIMEFRAMES: { id: TfId; label: string }[] = [
  { id: "1Y", label: "1Y" },
  { id: "5Y", label: "5Y" },
  { id: "10Y", label: "10Y" },
  { id: "20Y", label: "20Y" },
  { id: "ALL", label: "All" },
];
const TF_YEARS: Record<TfId, number | null> = { "1Y": 1, "5Y": 5, "10Y": 10, "20Y": 20, ALL: null };

const yearOf = (iso: string): number => new Date(iso).getFullYear();
const dateFmt = (iso: string): string =>
  new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

export function VerticalTimeline() {
  const {
    patient,
    patientEvents,
    selectedPatientId,
    match,
    isFilterActive,
    filterSignature,
    selectedEventId,
    openEvent,
  } = useDashboard();

  const bounds = useMemo(() => {
    const birth = new Date(patient.dob).getTime();
    const today = Date.now();
    return { birth, today, spanYears: Math.max(1, (today - birth) / YEAR) };
  }, [patient.dob]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 900, h: 620 });
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const [measured, setMeasured] = useState(false);
  const measuredRef = useRef(false);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setSize({ w: r.width, h: r.height });
      if (!measuredRef.current) {
        measuredRef.current = true;
        setMeasured(true);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fitAllPx = Math.max(3, (size.h - PAD_TOP - PAD_BOT) / bounds.spanYears);
  const clampPx = useCallback((p: number) => Math.min(MAX_PX, Math.max(fitAllPx, p)), [fitAllPx]);

  const [pxPerYear, setPxRaw] = useState(44);
  const pxRef = useRef(pxPerYear);
  pxRef.current = pxPerYear;
  const [activeTf, setActiveTf] = useState<TfId>("20Y");
  const activeTfRef = useRef(activeTf);
  activeTfRef.current = activeTf;

  const contentH = bounds.spanYears * pxPerYear + PAD_TOP + PAD_BOT;
  const timeToY = useCallback(
    (t: number, px = pxRef.current) => PAD_TOP + ((t - bounds.birth) / YEAR) * px,
    [bounds.birth],
  );

  const pendingScroll = useRef<number | null>(null);
  const applyView = useCallback(
    (px: number, scrollTop: number | null) => {
      pendingScroll.current = scrollTop;
      setPxRaw(clampPx(px));
    },
    [clampPx],
  );
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && pendingScroll.current != null) {
      el.scrollTop = Math.max(0, Math.min(pendingScroll.current, el.scrollHeight - el.clientHeight));
      pendingScroll.current = null;
    }
  }, [pxPerYear]);

  const setWindow = useCallback(
    (years: number | null, align: "bottom" | "top" | "center", centerT?: number) => {
      const h = sizeRef.current.h;
      const px = clampPx(years ? (h - PAD_TOP - PAD_BOT) / years : fitAllPx);
      const cH = bounds.spanYears * px + PAD_TOP + PAD_BOT;
      let st: number;
      if (align === "top") st = 0;
      else if (align === "center" && centerT != null)
        st = PAD_TOP + ((centerT - bounds.birth) / YEAR) * px - h / 2;
      else st = cH - h;
      applyView(px, st);
    },
    [applyView, clampPx, fitAllPx, bounds.birth, bounds.spanYears],
  );

  const prevPatient = useRef(selectedPatientId);
  useEffect(() => {
    if (prevPatient.current !== selectedPatientId) {
      prevPatient.current = selectedPatientId;
      setActiveTf("20Y");
      setWindow(DEFAULT_SPAN_YEARS, "bottom");
      return;
    }
    if (isFilterActive && match.range) {
      const spanYears = Math.max(0.4, ((match.range.end - match.range.start) / YEAR) * 1.4);
      const h = sizeRef.current.h;
      const fitPx = clampPx((h - PAD_TOP - PAD_BOT) / spanYears);
      // Zoom IN to focus a narrow match, but NEVER zoom out to fit a broad filter — that was
      // yanking the whole view all the way out on every category toggle. Keep at least the current
      // zoom and just bring the matches into view by centring on them.
      const px = Math.max(pxRef.current, fitPx);
      const centerT = (match.range.start + match.range.end) / 2;
      applyView(px, PAD_TOP + ((centerT - bounds.birth) / YEAR) * px - h / 2);
    } else {
      const y = TF_YEARS[activeTfRef.current];
      setWindow(y, y ? "bottom" : "top");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterSignature, measured]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const anchorVY = e.clientY - rect.top;
      const anchorT = bounds.birth + ((el.scrollTop + anchorVY - PAD_TOP) / pxRef.current) * YEAR;
      const newPx = clampPx(pxRef.current * (e.deltaY > 0 ? 0.9 : 1.1));
      const newContentY = PAD_TOP + ((anchorT - bounds.birth) / YEAR) * newPx;
      setActiveTf("ALL");
      applyView(newPx, newContentY - anchorVY);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [applyView, clampPx, bounds.birth]);

  const dragY = useRef<number | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    dragY.current = e.clientY;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (dragY.current == null || !scrollRef.current) return;
    scrollRef.current.scrollTop -= e.clientY - dragY.current;
    dragY.current = e.clientY;
  };
  const endDrag = () => {
    dragY.current = null;
  };

  const pickTimeframe = (tf: TfId) => {
    setActiveTf(tf);
    const y = TF_YEARS[tf];
    setWindow(y, y ? "bottom" : "top");
  };

  const [hovered, setHovered] = useState<string | null>(null);

  const shown = useMemo(
    () =>
      patientEvents
        .filter((e) => match.matchIds.has(e.id))
        .slice()
        .sort((a, b) => a.date.localeCompare(b.date)),
    [patientEvents, match.matchIds],
  );

  const todayY = timeToY(bounds.today);

  // RIGHT timeline — durations: one lane each (earliest nearest the spine), label pushed down.
  const durLayout = useMemo(() => {
    const items = shown
      .map((e) => ({ e, span: eventSpanFor(e) }))
      .filter((x) => x.span && (x.span.ongoing || x.span.days >= MIN_BAR_DAYS))
      .map((x) => ({
        e: x.e,
        startY: timeToY(new Date(x.span!.start).getTime(), pxPerYear),
        endY: x.span!.ongoing ? todayY : timeToY(x.span!.end, pxPerYear),
        ongoing: x.span!.ongoing,
        span: x.span!,
      }))
      .sort((a, b) => a.startY - b.startY);
    // lane = reverse start order (latest nearest the labels/centre) so each label's leader to
    // its bar only ever passes over lanes that haven't started yet — never crossing a live bar.
    const n = items.length;
    let lastLabelBottom = -1e9;
    const rows = items.map((it, index) => {
      const labelTop = Math.max(it.startY - CARD_H / 2, lastLabelBottom + CARD_GAP);
      lastLabelBottom = labelTop + CARD_H;
      return { ...it, lane: n - 1 - index, labelY: labelTop + CARD_H / 2, endY: Math.max(it.endY, it.startY + 6) };
    });
    return { rows, nLanes: n };
  }, [shown, pxPerYear, timeToY, todayY]);

  // LEFT timeline — one-off events: node on the spine + card, alternating L/R of the spine
  // with push-down PER SIDE, so each side only holds half the events (far less stacking).
  const pointLayout = useMemo(() => {
    let leftBottom = -1e9;
    let rightBottom = -1e9;
    return shown
      .filter((e) => {
        const s = eventSpanFor(e);
        return !(s && (s.ongoing || s.days >= MIN_BAR_DAYS));
      })
      .map((e, i) => {
        const nodeY = timeToY(new Date(e.date).getTime(), pxPerYear);
        const side: "left" | "right" = i % 2 === 0 ? "left" : "right";
        let top = nodeY - CARD_H / 2;
        if (side === "left") {
          top = Math.max(top, leftBottom + CARD_GAP);
          leftBottom = top + CARD_H;
        } else {
          top = Math.max(top, rightBottom + CARD_GAP);
          rightBottom = top + CARD_H;
        }
        return { e, nodeY, side, cardY: top + CARD_H / 2 };
      });
  }, [shown, pxPerYear, timeToY]);

  // Geometry: the screen splits into two panels. LEFT = a two-sided events timeline centred in
  // its panel (cards alternate to either side of the spine, so each side holds only half of them).
  // RIGHT = the durations panel: a spine near its left edge carrying the year ruler, a compact
  // label, then the bars fanned across the remaining width.
  const leftRight = Math.round(size.w / 2 - MID_GAP / 2); // right edge of the events panel
  const rightLeft = Math.round(size.w / 2 + MID_GAP / 2); // left edge of the durations panel
  const nLanes = durLayout.nLanes;

  const evtAxisX = Math.round((12 + leftRight) / 2); // events spine = centre of the left panel
  const evtCardW = Math.max(130, Math.min(360, evtAxisX - NODE_GAP - 12));

  const durAxisX = rightLeft + 4;
  const durLabelLeft = durAxisX + 20; // clear the year pill sitting on the durations spine
  const durLabelW = DUR_LABEL_W;
  const durLabelRight = durLabelLeft + DUR_LABEL_W;
  const barsStart = durLabelRight + LABEL_GAP + 8;
  const barsRegion = Math.max(80, size.w - 16 - barsStart);
  const durLaneStep = Math.max(26, Math.min(112, nLanes > 0 ? barsRegion / nLanes : 48));
  const barLeft = (lane: number) => barsStart + lane * durLaneStep;

  const durMeta = (span: NonNullable<ReturnType<typeof eventSpanFor>>, cat: string): string => {
    const s = new Date(span.start).getFullYear();
    return `${cat} · ${s}–${span.ongoing ? "now" : new Date(span.end).getFullYear()}`;
  };

  const yearStep = pxPerYear >= 90 ? 1 : pxPerYear >= 42 ? 2 : pxPerYear >= 17 ? 5 : 10;
  const ticks = useMemo(() => {
    const y0 = new Date(bounds.birth).getFullYear();
    const y1 = new Date(bounds.today).getFullYear();
    const out: number[] = [];
    for (let yr = Math.ceil(y0 / yearStep) * yearStep; yr <= y1; yr += yearStep) out.push(yr);
    return out;
  }, [bounds.birth, bounds.today, yearStep]);

  const displayTf = isFilterActive ? null : activeTf;
  const dimClass = (id: string) => (hovered && hovered !== id ? styles.dim : "");
  // Smart zoom: when zoomed out, collapse to a dots + bars overview (cards fade away).
  const detail = pxPerYear >= DETAIL_PX;
  const fade = detail ? "" : styles.faded;

  return (
    <div className={styles.timeline}>
      <div className={styles.head}>
        <div className={styles.headName}>{patient.name}</div>
        <div className={styles.toolbar}>
          <span className={styles.hint}>scroll · ⌃zoom · drag</span>
          <div className={styles.tfGroup} role="group" aria-label="Timeframe">
            {TIMEFRAMES.map((t) => {
              const on = !isFilterActive && displayTf === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={on ? styles.tfBtnOn : styles.tfBtn}
                  aria-pressed={on}
                  onClick={() => pickTimeframe(t.id)}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className={styles.panelBar}>
        <span className={styles.pTitle}>One-off events</span>
        <span className={styles.pTitle}>Durations &amp; conditions</span>
      </div>

      <div
        ref={scrollRef}
        className={styles.scroll}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
      >
        <div className={styles.content} style={{ height: contentH }}>
          <div className={styles.spine} style={{ left: evtAxisX, top: PAD_TOP, height: Math.max(0, contentH - PAD_TOP - PAD_BOT) }} />
          <div className={styles.spine} style={{ left: durAxisX, top: PAD_TOP, height: Math.max(0, contentH - PAD_TOP - PAD_BOT) }} />

          {/* One shared time grid: a faint full-width line + a single year label per tick, so both
              panels read against the same dates without duplicating the ruler. */}
          {ticks.map((yr) => {
            const y = timeToY(new Date(yr, 0, 1).getTime());
            return (
              <span key={yr}>
                <span className={styles.grid} style={{ top: y, left: 12, width: Math.max(0, size.w - 24) }} />
                <span className={styles.tickLabel} style={{ left: evtAxisX, top: y }}>{yr}</span>
                <span className={styles.tickLabel} style={{ left: durAxisX, top: y }}>{yr}</span>
              </span>
            );
          })}
          <span className={styles.gridToday} style={{ top: todayY, left: 12, width: Math.max(0, size.w - 24) }} />
          <span className={styles.todayLabel} style={{ left: evtAxisX, top: todayY }}>Today</span>
          <span className={styles.todayLabel} style={{ left: durAxisX, top: todayY }}>Today</span>

          {/* LEFT — one-off events (cards alternate to either side of the spine). */}
          {pointLayout.map(({ e, nodeY, side, cardY }) => {
            const meta = CATEGORY_META[e.category];
            const sel = e.id === selectedEventId;
            const cardInner = side === "left" ? evtAxisX - NODE_GAP : evtAxisX + NODE_GAP;
            const cardX = side === "left" ? cardInner - evtCardW : cardInner;
            return (
              <div
                key={e.id}
                className={dimClass(e.id)}
                onMouseEnter={() => setHovered(e.id)}
                onMouseLeave={() => setHovered(null)}
              >
                <span className={`${styles.connH} ${fade}`} style={{ left: Math.min(evtAxisX, cardInner), top: nodeY, width: NODE_GAP }} />
                {Math.abs(cardY - nodeY) > 0.5 && (
                  <span className={`${styles.connV} ${fade}`} style={{ left: cardInner, top: Math.min(nodeY, cardY), height: Math.abs(cardY - nodeY) }} />
                )}
                <button
                  type="button"
                  className={sel ? `${styles.node} ${styles.nodeSel}` : styles.node}
                  style={{ left: evtAxisX, top: nodeY, background: meta.color }}
                  onClick={() => openEvent(e.id)}
                  onPointerDown={(ev) => ev.stopPropagation()}
                  title={`${e.title} · ${dateFmt(e.date)}`}
                  aria-label={`${e.title}, ${dateFmt(e.date)}`}
                />
                <button
                  type="button"
                  className={`${styles.card} ${side === "left" ? styles.cardLeft : styles.cardRight} ${fade} ${sel ? styles.cardSel : ""}`}
                  style={{ left: cardX, top: cardY - CARD_H / 2, width: evtCardW, "--cat": meta.color } as React.CSSProperties}
                  onClick={() => openEvent(e.id)}
                  onPointerDown={(ev) => ev.stopPropagation()}
                >
                  <span className={styles.cardTitle}>{e.title}</span>
                  <span className={styles.cardMeta}>
                    {meta.short} · {yearOf(e.date)}
                  </span>
                </button>
              </div>
            );
          })}

          {/* RIGHT — durations. */}
          {durLayout.rows.map(({ e, startY, endY, ongoing, span, lane, labelY }) => {
            const meta = CATEGORY_META[e.category];
            const sel = e.id === selectedEventId;
            const bLeft = barLeft(lane);
            return (
              <div
                key={`dur-${e.id}`}
                className={dimClass(e.id)}
                onMouseEnter={() => setHovered(e.id)}
                onMouseLeave={() => setHovered(null)}
              >
                <span className={`${styles.connH} ${fade}`} style={{ left: durLabelRight, top: labelY, width: Math.max(0, bLeft - durLabelRight) }} />
                {Math.abs(labelY - startY) > 0.5 && (
                  <span className={`${styles.connV} ${fade}`} style={{ left: bLeft, top: Math.min(labelY, startY), height: Math.abs(labelY - startY) }} />
                )}
                <button
                  type="button"
                  className={`${styles.bar} ${ongoing ? styles.barOngoing : ""} ${sel ? styles.barSel : ""}`}
                  style={{ left: bLeft, top: startY, width: BAR_W, height: endY - startY, background: meta.color }}
                  onClick={() => openEvent(e.id)}
                  onPointerDown={(ev) => ev.stopPropagation()}
                  title={`${e.title} · ${durMeta(span, meta.short)}`}
                  aria-label={`${e.title}, ${ongoing ? "ongoing since" : "from"} ${dateFmt(e.date)}`}
                />
                <button
                  type="button"
                  className={`${styles.card} ${styles.cardRight} ${fade} ${sel ? styles.cardSel : ""}`}
                  style={{ left: durLabelLeft, top: labelY - CARD_H / 2, width: durLabelW, "--cat": meta.color } as React.CSSProperties}
                  onClick={() => openEvent(e.id)}
                  onPointerDown={(ev) => ev.stopPropagation()}
                >
                  <span className={styles.cardTitle}>{e.title}</span>
                  <span className={styles.cardMeta}>{durMeta(span, meta.short)}</span>
                </button>
              </div>
            );
          })}

          {shown.length === 0 && <div className={styles.empty}>No matching events.</div>}
        </div>
      </div>
    </div>
  );
}
