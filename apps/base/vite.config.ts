import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Front-end-only prototype. @mt/core is a workspace package consumed as SOURCE, so exclude it from
// dep pre-bundling — Vite must transform its .tsx (JSX) and resolve its import.meta.glob('*.csv').
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, open: false },
  optimizeDeps: { exclude: ["@mt/core"] },
});
