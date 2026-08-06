import type { Brand } from "@mt/core";

const HELVETICA = '"Helvetica Neue", Helvetica, Arial, "Segoe UI", sans-serif';

/**
 * Getronics skin — matched to getronics.com's live palette: the three-colour story is stark black,
 * clean white, and the signature neon green #02e600. Helvetica, 8px rounding, outline-black buttons.
 * The masthead becomes a bold near-black block (the site's black nav/footer) with a neon-green
 * live-rail; the neon reappears on the age-ruler focus box and the Summary toggle.
 */
export const brand: Brand = {
  id: "getronics",
  name: "Getronics",
  logo: "/logo.png",
  vars: {
    "--sans": HELVETICA,
    "--mono": HELVETICA,
    "--font-family-body": HELVETICA,
    "--font-family-heading": HELVETICA,
    // interactive — black primary, neon-green accent
    "--primary": "#111111",
    "--primary-hover": "#000000",
    "--on-primary": "#ffffff",
    "--accent": "#02e600",
    // focus ring is darkened to an accessible green (~4.5:1 on white; the neon #02e600 was ~1.4:1
    // and invisible as a keyboard-focus indicator). The vivid neon stays for fills/bars/accents.
    "--focus": "#0b8a0a",
    "--color-accent": "#111111",
    "--color-on-accent": "#ffffff",
    // canvas — bright, minimal, spacious (off-white like the site)
    "--bg": "#f6f6f6",
    "--surface": "#ffffff",
    "--inset": "#f2f2f2",
    "--hover": "#eeeeee",
    "--border": "#e3e3e3",
    "--border-strong": "#cfcfcf",
    "--divider": "#ededed",
    "--ink": "#0a0a0a",
    "--text": "#141414",
    "--text-muted": "#697377",
    // near-black sidebar with neon-green accent
    "--side-bg": "#0d0d0d",
    "--side-active-bar": "#02e600",
    "--side-active-bg": "rgba(2,230,0,0.12)",
    "--side-logo-tile": "#02e600",
    "--side-name": "#ffffff",
    "--side-nav": "#b0b0b0",
    "--side-nav-active": "#02e600",
    "--side-avatar-bg": "#1f1f1f",
    // masthead — kept WHITE (light default) per request; only the accents are neon green:
    // the top live-rail/ECG and the Summary toggle. (No --masthead-bg → light gradient fallback.)
    "--brand-rail": "#02e600",
    "--masthead-accent": "#02e600",
    "--masthead-on-accent": "#0a0a0a",
    // rounding
    "--r-card": "8px",
    "--r-control": "8px",
    "--r-chip": "8px",
    "--r-panel": "10px",
    "--radius-element": "8px",
    "--radius-container": "10px",
    "--radius-inner": "6px",
  },
};
