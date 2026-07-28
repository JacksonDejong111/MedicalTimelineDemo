/** Time-scale math for the timeline. All times are epoch milliseconds. */

export interface Domain {
  start: number;
  end: number;
}

export const DAY = 86_400_000;
export const YEAR = 365.2425 * DAY;

export const spanOf = (d: Domain): number => d.end - d.start;

/** Map a time to an x pixel within [0, width]. */
export const timeToX = (t: number, d: Domain, width: number): number =>
  ((t - d.start) / (d.end - d.start)) * width;

/** Inverse of timeToX. */
export const xToTime = (x: number, d: Domain, width: number): number =>
  d.start + (x / width) * (d.end - d.start);

export const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));

/**
 * Keep a domain inside `bounds` and no narrower than `minSpan`. Preserves the
 * requested span where possible, sliding it to fit rather than distorting it.
 */
export function clampDomain(d: Domain, bounds: Domain, minSpan: number): Domain {
  const boundSpan = bounds.end - bounds.start;
  const span = Math.min(Math.max(d.end - d.start, minSpan), boundSpan);
  let start = d.start;
  let end = start + span;
  if (start < bounds.start) {
    start = bounds.start;
    end = start + span;
  }
  if (end > bounds.end) {
    end = bounds.end;
    start = end - span;
  }
  if (start < bounds.start) start = bounds.start;
  return { start, end };
}

export interface Tick {
  t: number;
  label: string;
  major: boolean;
}

const startOfYear = (y: number): number => new Date(y, 0, 1).getTime();
const yearOf = (t: number): number => new Date(t).getFullYear();
const MONTH_LABEL = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Adaptive axis ticks: years when zoomed out, months, then weeks when zoomed in. */
export function ticksFor(d: Domain): Tick[] {
  const years = (d.end - d.start) / YEAR;
  const ticks: Tick[] = [];

  if (years > 3) {
    const step = years > 60 ? 10 : years > 30 ? 5 : years > 12 ? 2 : 1;
    const first = Math.ceil(yearOf(d.start) / step) * step;
    for (let y = first; y <= yearOf(d.end) + 1; y += step) {
      const t = startOfYear(y);
      if (t >= d.start && t <= d.end) ticks.push({ t, label: String(y), major: true });
    }
  } else if (years > 0.5) {
    const monthStep = years > 1.5 ? 3 : 1;
    const c = new Date(d.start);
    let m = Math.ceil(c.getMonth() / monthStep) * monthStep;
    let y = c.getFullYear();
    if (m > 11) {
      m -= 12;
      y += 1;
    }
    let t = new Date(y, m, 1).getTime();
    while (t <= d.end) {
      const dt = new Date(t);
      const isJan = dt.getMonth() === 0;
      ticks.push({
        t,
        label: isJan ? String(dt.getFullYear()) : MONTH_LABEL[dt.getMonth()],
        major: isJan,
      });
      let nm = dt.getMonth() + monthStep;
      let ny = dt.getFullYear();
      if (nm > 11) {
        nm -= 12;
        ny += 1;
      }
      t = new Date(ny, nm, 1).getTime();
    }
  } else {
    const c = new Date(d.start);
    c.setHours(0, 0, 0, 0);
    let t = c.getTime();
    while (t <= d.end) {
      const dt = new Date(t);
      ticks.push({
        t,
        label: `${MONTH_LABEL[dt.getMonth()]} ${dt.getDate()}`,
        major: dt.getDate() <= 7,
      });
      t += 7 * DAY;
    }
  }
  return ticks;
}
