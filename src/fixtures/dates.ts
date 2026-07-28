/**
 * Relative-date helpers for fixtures. Dates are anchored to "now" (module load) so the
 * future region — scheduled / due / overdue — stays correct whenever the mockup is opened,
 * instead of rotting against a hard-coded calendar. Patient DOBs stay absolute (a birth year).
 */
const TODAY = new Date();
const pad = (n: number): string => String(n).padStart(2, "0");

export const iso = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const shift = (base: Date, o: { days?: number; months?: number; years?: number }): string => {
  const d = new Date(base);
  if (o.years) d.setFullYear(d.getFullYear() + o.years);
  if (o.months) d.setMonth(d.getMonth() + o.months);
  if (o.days) d.setDate(d.getDate() + o.days);
  return iso(d);
};

export const daysAgo = (n: number): string => shift(TODAY, { days: -n });
export const daysAhead = (n: number): string => shift(TODAY, { days: n });
export const monthsAgo = (n: number): string => shift(TODAY, { months: -n });
export const monthsAhead = (n: number): string => shift(TODAY, { months: n });
export const yearsAgo = (n: number): string => shift(TODAY, { years: -n });
export const TODAY_ISO = iso(TODAY);
