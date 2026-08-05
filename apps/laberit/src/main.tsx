import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@astryxdesign/theme-neutral/theme.css";
import "@astryxdesign/core/astryx.css";
import "@mt/core/global.css";
import { App, initTheme } from "@mt/core";
import { brand } from "./brand";

initTheme(brand);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
