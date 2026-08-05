import { applyTokens, applyBrand, type Theme } from "./applyTokens";

/**
 * A BRAND = a per-hospital skin: a flat map of CSS custom-property overrides (colors, fonts, radii,
 * sidebar chrome) layered on top of the base theme. Each app in the monorepo passes its own brand to
 * initTheme(); the components need no changes because everything styles via `var(--*)`.
 */
export interface Brand {
  id: string;
  name: string;
  vars: Record<string, string>;
  /** Optional brand logo shown top-left in place of the built-in "Patient Timeline" mark. A URL/path
   *  (e.g. "/logo.svg" served from the app's public/ dir). If it fails to load, the mark falls back. */
  logo?: string;
  /** Accessible name for the logo image (defaults to the brand name). */
  logoAlt?: string;
}

// The active brand is held here so it can be re-applied after every applyTokens (e.g. the dark toggle
// calls setTheme → applyTokens, which would otherwise wipe the brand overrides).
let activeBrand: Brand | null = null;

/** The active brand (or null for the unbranded base app) — lets components read brand.logo, etc. */
export const getBrand = (): Brand | null => activeBrand;

/** Read the current theme off the root (source of truth is the applied `data-theme`). */
export const getTheme = (): Theme =>
  (document.documentElement.getAttribute("data-theme") as Theme) || "light";

/** Apply + persist a theme (and re-apply the active brand on top). */
export function setTheme(t: Theme): void {
  applyTokens(t);
  if (activeBrand) applyBrand(activeBrand.vars);
  try {
    localStorage.setItem("theme", t);
  } catch {
    /* ignore */
  }
}

/**
 * Apply the theme and overlay the app's brand (if any). The app is LIGHT-only — the dark/day-night
 * toggle was removed, so this always applies the light theme (ignoring any previously-saved
 * preference, so no one is left stuck in dark).
 */
export function initTheme(brand?: Brand): Theme {
  activeBrand = brand ?? null;
  const t: Theme = "light";
  applyTokens(t);
  if (activeBrand) {
    applyBrand(activeBrand.vars);
    document.documentElement.setAttribute("data-brand", activeBrand.id);
  }
  return t;
}
