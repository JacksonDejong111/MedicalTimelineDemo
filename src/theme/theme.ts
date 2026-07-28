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

/** Resolve the initial theme (saved preference → OS preference → light) and apply it. */
export function initTheme(): Theme {
  let t: Theme = "light";
  try {
    const saved = localStorage.getItem("theme");
    t =
      saved === "dark" || saved === "light"
        ? saved
        : window.matchMedia?.("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
  } catch {
    /* ignore */
  }
  applyTokens(t);
  return t;
}
