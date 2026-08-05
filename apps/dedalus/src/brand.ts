import type { Brand } from "@mt/core";

const MONTSERRAT = '"Montserrat", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

/**
 * Dedalus skin — matched to dedalus.com's live palette: Montserrat throughout, the signature
 * brand blue #1d4f91, the soft lime-green CTA #c5e86c (dark text on lime, as their buttons do),
 * a cool-white canvas, generous 8px rounding. The masthead becomes a solid Dedalus-blue band —
 * the site leads with blue — trimmed with a lime live-rail.
 */
export const brand: Brand = {
  id: "dedalus",
  name: "Dedalus",
  logo: "/logo.png",
  vars: {
    // fonts (ours + Astryx)
    "--sans": MONTSERRAT,
    "--mono": MONTSERRAT,
    "--font-family-body": MONTSERRAT,
    "--font-family-heading": MONTSERRAT,
    // interactive (ours) — brand blue primary, lime accent
    "--primary": "#1d4f91",
    "--primary-hover": "#163b6e",
    "--on-primary": "#ffffff",
    "--accent": "#c5e86c",
    "--focus": "#1d4f91",
    // interactive (Astryx components)
    "--color-accent": "#1d4f91",
    "--color-on-accent": "#ffffff",
    // canvas — cool clinical white with a faint blue cast
    "--bg": "#eef2f6",
    "--surface": "#ffffff",
    "--inset": "#f2f5f9",
    "--hover": "#eef2f6",
    "--border": "#dbe2ea",
    "--border-strong": "#c7d1dd",
    "--divider": "#e6ecf2",
    "--ink": "#1a2740",
    "--text": "#26364f",
    "--text-muted": "#5b6b82",
    // blue sidebar chrome + lime active bar
    "--side-bg": "#1d4f91",
    "--side-active-bar": "#c5e86c",
    "--side-active-bg": "rgba(255,255,255,0.10)",
    "--side-logo-tile": "#c5e86c",
    "--side-name": "#eef4fb",
    "--side-nav": "#b7c8de",
    "--side-nav-active": "#ffffff",
    "--side-avatar-bg": "#2c5c9c",
    // masthead — a solid Dedalus-blue header block with a lime live-rail
    "--masthead-bg": "linear-gradient(180deg, #1d4f91, #16436e)",
    "--masthead-ink": "#ffffff",
    "--masthead-sub": "rgba(255,255,255,0.74)",
    "--masthead-eyebrow": "rgba(255,255,255,0.60)",
    "--masthead-divider": "rgba(255,255,255,0.18)",
    "--masthead-border": "#0f3059",
    "--brand-rail": "#c5e86c",
    "--masthead-accent": "#c5e86c",
    "--masthead-on-accent": "#16375f",
    "--masthead-chip-bg": "rgba(255,255,255,0.12)",
    "--masthead-chip-border": "rgba(255,255,255,0.28)",
    "--masthead-chip-ink": "rgba(255,255,255,0.90)",
    // rounding (ours + Astryx)
    "--r-card": "8px",
    "--r-control": "8px",
    "--r-chip": "8px",
    "--r-panel": "10px",
    "--radius-element": "8px",
    "--radius-container": "10px",
    "--radius-inner": "6px",
  },
};
