import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// @mt/core is consumed as SOURCE — exclude from pre-bundling so Vite transforms its .tsx + globs.
export default defineConfig({
  plugins: [react()],
  server: { port: 5176, open: false },
  optimizeDeps: { exclude: ["@mt/core"] },
});
