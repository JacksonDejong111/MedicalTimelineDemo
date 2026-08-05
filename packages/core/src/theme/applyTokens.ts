import { color, darkColor, categoryColor, laneColor, vitalColor, radius, space, font, timing } from "./tokens";

/** camelCase -> kebab-case, so `borderStrong` -> `border-strong` (matches dementIA var names). */
const kebab = (s: string): string => s.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());

export type Theme = "light" | "dark";

/**
 * The flat map of CSS custom properties for a theme, derived from the typed tokens so the two can
 * never drift. Only the neutral `color` set differs between light and dark — category/lane hues,
 * radii, spacing and fonts are shared.
 */
function buildVars(theme: Theme): Record<string, string> {
  const c = theme === "dark" ? darkColor : color;
  return {
    ...Object.fromEntries(Object.entries(c).map(([k, v]) => [`--${kebab(k)}`, v])),
    ...Object.fromEntries(Object.entries(categoryColor).map(([k, v]) => [`--cat-${k}`, v])),
    ...Object.fromEntries(Object.entries(laneColor).map(([k, v]) => [`--lane-${k}`, v])),
    ...Object.fromEntries(Object.entries(vitalColor).map(([k, v]) => [`--vital-${k}`, v])),
    ...Object.fromEntries(Object.entries(radius).map(([k, v]) => [`--r-${kebab(k)}`, v])),
    ...Object.fromEntries(Object.entries(space).map(([k, v]) => [`--sp-${k}`, v])),
    ...Object.fromEntries(Object.entries(timing).map(([k, v]) => [`--t-${k}`, v])),
    "--sans": font.sans,
    "--mono": font.mono,
    "--hairline": "1px solid var(--border)",
  };
}

/** Write every token onto :root for the given theme, and stamp `data-theme` (call on theme change). */
export function applyTokens(theme: Theme = "light", el: HTMLElement = document.documentElement): void {
  for (const [name, value] of Object.entries(buildVars(theme))) {
    el.style.setProperty(name, value);
  }
  el.setAttribute("data-theme", theme);
  el.style.colorScheme = theme;
}

/**
 * Overlay a BRAND on top of the base theme — a flat map of CSS custom-property overrides (our tokens
 * like `--primary`/`--sans`/`--side-bg`/`--r-card` AND Astryx's `--color-accent`/`--font-family-*`/
 * `--radius-*`, so both our components and the design-system components restyle). Must run AFTER
 * applyTokens (which is why theme.ts re-applies the active brand on every theme change).
 */
export function applyBrand(vars: Record<string, string>, el: HTMLElement = document.documentElement): void {
  for (const [name, value] of Object.entries(vars)) el.style.setProperty(name, value);
}
