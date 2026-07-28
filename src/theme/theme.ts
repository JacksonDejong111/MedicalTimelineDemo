import { applyTokens, type Theme } from "./applyTokens";

/** Read the current theme off the root (source of truth is the applied `data-theme`). */
export const getTheme = (): Theme =>
  (document.documentElement.getAttribute("data-theme") as Theme) || "light";

/** Apply + persist a theme. Chart review happens in dim rooms — this is a real preference. */
export function setTheme(t: Theme): void {
  applyTokens(t);
  try {
    localStorage.setItem("theme", t);
  } catch {
    /* ignore */
  }
}

/**
 * Resolve the initial theme and apply it. Default is now LIGHT — the app runs on the Astryx design
 * system, whose components are light-only, so a light base keeps everything coherent. A saved
 * preference still wins.
 */
export function initTheme(): Theme {
  let t: Theme = "light";
  try {
    const saved = localStorage.getItem("theme");
    if (saved === "dark" || saved === "light") t = saved;
  } catch {
    /* ignore */
  }
  applyTokens(t);
  return t;
}
