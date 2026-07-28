import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { initTheme } from "./theme/theme";
import "./theme/global.css";
// Astryx design system (migration in progress): token values + pre-compiled component styles.
import "@astryxdesign/theme-neutral/theme.css";
import "@astryxdesign/core/astryx.css";
import App from "./App";

// Inject the design tokens as CSS custom properties on :root before first paint (resolving the
// saved / OS-preferred light|dark theme), so CSS (var(--token)) and inline SVG read one source.
initTheme();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
