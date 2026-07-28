import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Front-end-only prototype: no proxy, no backend. Custom SVG timeline/body-map, no heavy libs.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, open: false },
});
