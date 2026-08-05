/**
 * Broken-axis time compression for the focus detail bands.
 *
 * The real patients' whole record sits in a ~1.5-year window, yet the chart's time axis can span
 * decades (birth → today) — so short medication/treatment courses collapse to sub-pixel stubs and
 * most of the width is empty. This builds a PIECEWISE scale over the visible window: stretches with
 * no events that are longer than a threshold are squeezed to a fixed sliver (drawn with a `//` break
 * marker), and the remaining event-bearing time is distributed proportionally across the freed width.
 * When the window has no long empty gaps the result is exactly the linear scale (no visual change).
 *
 * The scale is expressed in NORMALIZED plot units (u ∈ [0,1]) so every band that shares the axis can
 * map it to pixels with its own plot width and stay pixel-aligned.
 */

export interface ScaleSeg {
  t0: number; // fractional-year range start
  t1: number; // fractional-year range end
  u0: number; // normalized plot position at t0
  u1: number; // normalized plot position at t1
  gap: boolean; // true → a compressed empty stretch (render a break marker)
}

/** A trivial single linear segment covering the whole window (the no-compression case). */
const linear = (s: number, e: number): ScaleSeg[] => [{ t0: s, t1: e, u0: 0, u1: 1, gap: false }];

/**
 * Build the compressed scale for window [winS, winE] given the time intervals that carry data
 * (span ranges as [s,e]; instantaneous points as [y,y]). Empty stretches longer than
 * ~8% of the window (min 0.75yr) are compressed.
 */
export function buildCompressedScale(
  winS: number,
  winE: number,
  intervals: [number, number][],
): ScaleSeg[] {
  const span = winE - winS;
  if (span <= 0) return linear(winS, winE);

  const GAP_MIN = Math.max(0.75, span * 0.08); // shortest empty stretch we bother compressing
  const GAP_U = 0.05; // normalized width a compressed gap keeps (≈ a thin sliver + break marker)

  // Clip intervals to the window, drop those outside it, sort by start.
  const clipped = intervals
    .map(([a, b]) => [Math.max(winS, Math.min(a, b)), Math.min(winE, Math.max(a, b))] as [number, number])
    .filter(([a, b]) => b >= winS && a <= winE)
    .sort((p, q) => p[0] - q[0]);

  // Merge overlapping/touching active intervals.
  const active: [number, number][] = [];
  for (const iv of clipped) {
    const last = active[active.length - 1];
    if (last && iv[0] <= last[1] + 1e-9) last[1] = Math.max(last[1], iv[1]);
    else active.push([iv[0], iv[1]]);
  }
  if (active.length === 0) return linear(winS, winE);

  // Walk the window left→right, emitting active runs and the gaps between them. A gap only counts as
  // "compressed" if it clears GAP_MIN; sub-threshold gaps stay linear (folded into active width).
  type Raw = { t0: number; t1: number; gap: boolean };
  const raw: Raw[] = [];
  const pushGap = (a: number, b: number): void => {
    if (b - a > 1e-9) raw.push({ t0: a, t1: b, gap: b - a >= GAP_MIN });
  };
  let cursor = winS;
  for (const [a, b] of active) {
    if (a > cursor) pushGap(cursor, a);
    raw.push({ t0: Math.max(cursor, a), t1: b, gap: false });
    cursor = Math.max(cursor, b);
  }
  if (cursor < winE) pushGap(cursor, winE);

  // Coalesce neighbouring non-compressed segments so proportional allocation sees one active run.
  const segs: Raw[] = [];
  for (const s of raw) {
    const last = segs[segs.length - 1];
    if (last && !last.gap && !s.gap) last.t1 = s.t1;
    else segs.push({ ...s });
  }

  const nGap = segs.filter((s) => s.gap).length;
  if (nGap === 0) return linear(winS, winE); // nothing worth compressing → plain linear

  const activeYears = segs.filter((s) => !s.gap).reduce((m, s) => m + (s.t1 - s.t0), 0);
  const gapU = Math.min(GAP_U, 0.6 / nGap); // never let gaps eat more than 60% of the width
  const activeU = 1 - nGap * gapU;

  let u = 0;
  const out: ScaleSeg[] = segs.map((s) => {
    const w = s.gap
      ? gapU
      : activeYears > 0
        ? ((s.t1 - s.t0) / activeYears) * activeU
        : activeU / Math.max(1, segs.length - nGap);
    const seg: ScaleSeg = { t0: s.t0, t1: s.t1, u0: u, u1: u + w, gap: s.gap };
    u += w;
    return seg;
  });
  out[out.length - 1].u1 = 1; // guard against float drift
  return out;
}

/** Map a fractional year to its normalized plot position under a (possibly compressed) scale. */
export function uAt(scale: ScaleSeg[], y: number): number {
  if (scale.length === 0) return 0;
  if (y <= scale[0].t0) return scale[0].u0;
  const last = scale[scale.length - 1];
  if (y >= last.t1) return last.u1;
  for (const s of scale) {
    if (y <= s.t1) {
      const d = s.t1 - s.t0;
      return d > 1e-9 ? s.u0 + ((y - s.t0) / d) * (s.u1 - s.u0) : s.u0;
    }
  }
  return last.u1;
}
