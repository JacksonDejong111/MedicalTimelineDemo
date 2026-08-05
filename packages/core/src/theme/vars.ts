/**
 * CSS-variable aliases for the tokens used INLINE in SVG (fills/strokes). Using `var(--token)`
 * instead of the imported hex means marks re-color instantly when the theme swaps the `:root`
 * variables — no re-render needed. Shape matches the token keys these components reference.
 */
export const v = {
  ink: "var(--ink)",
  surface: "var(--surface)",
  bg: "var(--bg)",
  inset: "var(--inset)",
  abnormal: "var(--abnormal)",
  danger: "var(--danger)",
  warn: "var(--warn)",
  success: "var(--success)",
  divider: "var(--divider)",
  border: "var(--border)",
  borderStrong: "var(--border-strong)",
  textFaint: "var(--text-faint)",
  textMuted: "var(--text-muted)",
  primary: "var(--primary)",
  accent: "var(--accent)",
  onPrimary: "var(--on-primary)",
} as const;
