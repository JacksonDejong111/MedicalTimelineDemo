import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Astryx design system: token values + pre-compiled component styles.
import "@astryxdesign/theme-neutral/theme.css";
import "@astryxdesign/core/astryx.css";
// Shared core: the whole dashboard + its base theme. A brand app swaps only the theme (Phase 2).
import "@mt/core/global.css";
import { App, initTheme } from "@mt/core";

// Inject the design tokens as CSS custom properties on :root before first paint (resolving the
// saved / OS-preferred light|dark theme), so CSS (var(--token)) and inline SVG read one source.
initTheme();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
