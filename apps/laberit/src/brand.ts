import type { Brand } from "@mt/core";

const ROBOTO = '"Roboto", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

/**
 * Läberit SINASUITE skin — matched to laberit.com's live palette: the three-colour story is deep
 * black/navy, white, and the signature magenta-rose #e22658. Roboto headings, sharp 3–4px rounding,
 * blue links. The masthead becomes a black/dark-navy block (their dark hero sections) with a rose
 * live-rail; the rose reappears on the age-ruler focus box and the Summary toggle.
 */
export const brand: Brand = {
  id: "laberit",
  name: "SINASUITE",
  logo: "/logo.png",
  logoAlt: "Läberit",
  vars: {
    "--sans": ROBOTO,
    "--mono": ROBOTO,
    "--font-family-body": ROBOTO,
    "--font-family-heading": ROBOTO,
    // interactive — dark-navy primary, magenta-rose accent, blue focus (their link blue)
    "--primary": "#101f2d",
    "--primary-hover": "#0a161f",
    "--on-primary": "#ffffff",
    "--accent": "#e22658",
    "--focus": "#1e73be",
    "--color-accent": "#101f2d",
    "--color-on-accent": "#ffffff",
    // canvas — cool clinical white
    "--bg": "#eef1f4",
    "--surface": "#ffffff",
    "--inset": "#f4f6f8",
    "--hover": "#eef1f4",
    "--border": "#d9dfe5",
    "--border-strong": "#c3ccd4",
    "--divider": "#e5eaef",
    "--ink": "#101f2d",
    "--text": "#1c2b3a",
    "--text-muted": "#5a6b7b",
    // brand header bar tinted to the logo tile's navy so the LÄBERIT lockup reads seamless (no white box)
    "--brand-header-bg": "#101f2d",
    "--brand-header-border": "#101f2d",
    // the wordmark is wider than the others — trim its display height a touch
    "--brand-logo-height": "48px",
    // black/dark-navy sidebar with a rose active bar
    "--side-bg": "#0d1a26",
    "--side-active-bar": "#e22658",
    "--side-active-bg": "rgba(226,38,88,0.14)",
    "--side-logo-tile": "#e22658",
    "--side-name": "#eef2f6",
    "--side-nav": "#a9b6c2",
    "--side-nav-active": "#ffffff",
    "--side-avatar-bg": "#1c3550",
    // masthead — a black/dark-navy header block with a rose live-rail
    "--masthead-bg": "linear-gradient(180deg, #16283a, #0c1826)",
    "--masthead-ink": "#ffffff",
    "--masthead-sub": "rgba(255,255,255,0.72)",
    "--masthead-eyebrow": "rgba(255,255,255,0.56)",
    "--masthead-divider": "rgba(255,255,255,0.14)",
    "--masthead-border": "#0a141f",
    "--brand-rail": "#e22658",
    "--masthead-accent": "#e22658",
    "--masthead-on-accent": "#ffffff",
    "--masthead-chip-bg": "rgba(255,255,255,0.10)",
    "--masthead-chip-border": "rgba(255,255,255,0.24)",
    "--masthead-chip-ink": "rgba(255,255,255,0.88)",
    // sharp, clinical rounding
    "--r-card": "4px",
    "--r-control": "4px",
    "--r-chip": "3px",
    "--r-panel": "5px",
    "--radius-element": "4px",
    "--radius-container": "5px",
    "--radius-inner": "3px",
  },
};
