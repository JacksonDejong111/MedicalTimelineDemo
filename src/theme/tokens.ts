/**
 * Design tokens — the SINGLE SOURCE OF TRUTH for every color, radius, space and font
 * in the app. Nothing else hardcodes a hex value: CSS reads these via `var(--token)`
 * (injected by applyTokens.ts) and TS reads them directly (e.g. SVG marker fills).
 *
 * Ported verbatim from the dementIA / Vithas clinic theme (apps/clinic light palette)
 * so the two products read as one family: deep navy chrome, warm off-white canvas,
 * white cards with hairline borders, restrained radii, Plus Jakarta Sans.
 */

/** Core palette (dementIA clinic, light theme). */
export const color = {
  // Canvas + cards
  bg: "#f4f2ee", // warm off-white page
  surface: "#ffffff", // white cards
  inset: "#faf8f4", // subtle inset / hover fill
  hover: "#faf8f4",

  // Hairline borders / dividers
  border: "#e8e3da",
  borderStrong: "#d9d4ca",
  divider: "#efeae1",
  rowDivider: "#f1ece3",

  // Ink / text ramp
  ink: "#161d28",
  text: "#1b2330",
  textMuted: "#5c6573",
  textDim: "#6a727e",
  textFaint: "#9aa1ab",
  textDisabled: "#b6bcc4",

  // Interactive primary + the one calm accent
  primary: "#2f4a6b",
  primaryHover: "#27405d",
  onPrimary: "#ffffff",
  accent: "#6f93bd", // steel-blue accent (dementIA --side-active-bar)
  focus: "#4c8dff", // accessible focus ring

  // Avatars / tiles
  avatarBg: "#eef2f7",
  avatarFg: "#3a5575",

  // Body-map figure
  bodyFill: "#e7ebf1",
  bodyStroke: "#c3ccd8",

  // Status (reused from dementIA risk ramp)
  success: "#3f7d5e",
  warn: "#b07522",
  danger: "#a8462f",
  abnormal: "#cf3a2a", // RESERVED: clinically abnormal lab values / flags on the swimlane timeline
  track: "#ece7dd",

  // Navy sidebar chrome (the left column / brand). dementIA --side-*.
  sideBg: "#1e2836",
  sideLogoTile: "#3a5575",
  sideLabel: "#5d6878",
  sideNav: "#aeb6c1",
  sideNavActive: "#ffffff",
  sideActiveBg: "rgba(255,255,255,0.07)",
  sideActiveBar: "#6f93bd",
  sideDivider: "rgba(255,255,255,0.08)",
  sideAvatarBg: "#33445b",
  sideAvatarFg: "#cdd7e4",
  sideName: "#eef1f5",
  sideSub: "#7e8896",
} as const;

/**
 * Dark theme — real colors for dim reading rooms, NOT an inverted filter. Same keys as `color`
 * so applyTokens can swap the whole set. Deep desaturated slate surfaces, lifted ink, status hues
 * brightened just enough to hold on a dark canvas.
 */
/**
 * Dark theme — retuned as the "clinical instrument" identity: a cool charcoal monitor canvas (NOT
 * pure black), calibrated cool-gray graticule borders, high-clarity readout text, and a cyan
 * interactive accent. The vivid status hues (ECG-green / arterial-coral / resp-amber) come from the
 * standardized patient-monitor palette, so meaning — not decoration — carries the colour.
 */
export const darkColor: Record<keyof typeof color, string> = {
  bg: "#0b1014", // deep cool charcoal — the monitor bezel/canvas
  surface: "#111a20", // instrument panel
  inset: "#16212a",
  hover: "#1c2831",
  border: "#25333c", // cool graticule hairline
  borderStrong: "#35484f",
  divider: "#1b2731",
  rowDivider: "#17222a",
  ink: "#ecf3f5", // high-clarity readout white (faint cool cast)
  text: "#d2dde2",
  textMuted: "#90a2aa",
  textDim: "#83959d",
  textFaint: "#61737c",
  textDisabled: "#47565e",
  primary: "#3d97a9", // instrument cyan-teal (interactive)
  primaryHover: "#4bb0c4",
  onPrimary: "#04131a", // dark key-cap text on cyan
  accent: "#35b8d0", // SpO2 cyan — focus window / accents
  focus: "#46c8e0",
  avatarBg: "#1a2731",
  avatarFg: "#a6c1cb",
  bodyFill: "#18232b",
  bodyStroke: "#35484f",
  success: "#33cf86", // ECG green
  warn: "#e2ba52", // respiration amber
  danger: "#f2596d", // arterial coral
  abnormal: "#ff6f7e", // alarm coral
  track: "#22303a",
  sideBg: "#080c10", // deepest bezel
  sideLogoTile: "#1c3a4a",
  sideLabel: "#55656f",
  sideNav: "#9aa8b2",
  sideNavActive: "#ffffff",
  sideActiveBg: "rgba(53,184,208,0.10)",
  sideActiveBar: "#35b8d0",
  sideDivider: "rgba(255,255,255,0.07)",
  sideAvatarBg: "#1c3140",
  sideAvatarFg: "#bcd2dd",
  sideName: "#eaf2f5",
  sideSub: "#74858f",
};

/**
 * Per-category colors for timeline lanes + markers. Muted, clinical (not neon),
 * spread across the hue wheel for lane separation, cohesive with the navy base.
 * Keys match EventCategory (data/types.ts).
 */
export const categoryColor = {
  diagnosis: "#a8462f", // rust red — the condition
  medication: "#2f7d84", // teal
  bloodwork: "#6d5f9c", // muted violet — labs
  treatment: "#3f7d5e", // green
  procedure: "#3a4f95", // indigo — surgery
  imaging: "#3f7d9c", // sky-slate
  immunization: "#b07522", // amber
  visit: "#6a727e", // neutral gray — routine
  milestone: "#8f5577", // plum — life events
} as const;

/**
 * Swimlane palette for the single-axis timeline. Hue encodes the lane at LOW saturation; the
 * renderer ALSO gives each lane a distinct shape cue (bar / line / diamond / tick / pin), so
 * meaning never rests on color alone (red/green CVD-safe). High-saturation red is RESERVED for
 * `color.abnormal` — it must never be a category hue.
 */
export const laneColor = {
  problem: "#4f6a86", // slate blue — bars
  medication: "#2f8085", // teal — bars
  treatment: "#4b8161", // green — bars
  vital: "#9c6d3f", // amber-brown — BP band + weight/BMI trends
  lab: "#6d5f9c", // violet — trend line
  procedure: "#3a4f95", // indigo — diamonds
  routine: "#737b86", // gray — ticks
  note: "#7f7a68", // warm gray — clinician notes
  milestone: "#8f5577", // plum — axis pins
} as const;

/**
 * Patient-monitor vital channels — the standardized hues a clinician already reads on an
 * IntelliVue/CARESCAPE screen. Used for the instrument masthead readouts and the live "now" trace;
 * each hue means something (green = ECG/alive/at-goal, coral = arterial/alarm), never decoration.
 * Theme-independent: these are calibrated to sit on the dark instrument canvas.
 */
export const vitalColor = {
  ecg: "#33cf86", // ECG green — live/now, at-goal
  spo2: "#3cc0dd", // SpO2 cyan
  abp: "#f2596d", // arterial pressure — coral (alarm/overdue/abnormal)
  resp: "#e2ba52", // respiration — amber (caution)
  mag: "#c98fe0", // secondary channel — magenta
} as const;

/** Restrained corner radii (dementIA: cards 6, controls 5, chips 4). */
export const radius = {
  card: "6px",
  control: "5px",
  chip: "4px",
  panel: "8px", // larger surfaces (patient cards / slide-in panel)
} as const;

/** 4px spacing scale. */
export const space = {
  xs: "4px",
  sm: "8px",
  md: "12px",
  lg: "16px",
  xl: "24px",
  xxl: "32px",
} as const;

export const font = {
  // Native system stack — reads as professional OS-native software (Segoe UI on Windows, SF on
  // macOS), not a webfont-driven demo. `mono` intentionally maps to the SAME family so every bit of
  // text on the page — labels, numeric readouts, everything — is one consistent professional face.
  sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", Arial, sans-serif',
  mono: '-apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", Arial, sans-serif',
} as const;

/** Motion — the timeline auto-zoom is ~400ms ease (spec §1). */
export const timing = {
  zoom: "400ms",
  panel: "260ms",
  fast: "120ms",
  ease: "cubic-bezier(0.4, 0, 0.2, 1)",
} as const;

/** Stacking order. */
export const z = {
  timeline: 1,
  bodymap: 5,
  bar: 10,
  panel: 30,
} as const;

export type ColorToken = keyof typeof color;
export type CategoryColorKey = keyof typeof categoryColor;
export type LaneColorKey = keyof typeof laneColor;
export type VitalColorKey = keyof typeof vitalColor;
