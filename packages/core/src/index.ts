/**
 * Public surface of @mt/core — everything a brand app needs to mount the dashboard. The apps stay
 * thin: they import <App/>, run initTheme(), and (Phase 2) apply their own brand tokens/logo/fonts.
 */
export { default as App } from "./App";
export { initTheme, getTheme, setTheme, getBrand, type Brand } from "./theme/theme";
export type { Theme } from "./theme/applyTokens";
