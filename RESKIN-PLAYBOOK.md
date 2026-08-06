# Multi‑Brand Reskin Playbook (Dedalus · Getronics · Läberit/SINASUITE)

Hand this file to the Claude Code instance working on the **other** software. It reproduces the
exact reskin we did on the "Medical Timeline" app: one shared codebase, three hospital‑brand skins
(Dedalus, Getronics, Läberit), the same logos, and the day/night toggle removed.

The **palette values, logo files, and scripts below are copy‑paste reusable**. The *wiring* differs
per app, so Part 4 tells you how to map these onto whatever token/theme system the target app uses.

> Reference project (source of truth for assets): `MedicalTimelineDemo`. Wherever this doc says
> "copy from the reference project," it means that repo's `apps/<brand>/...` files.

---

## 0. Goal & principles

- **Don't fork the code.** Keep ONE app/codebase. A "brand" is only a flat map of **CSS custom‑property
  overrides** applied to `:root` *after* the base theme loads. Every component keeps styling via
  `var(--token)`, so no component logic changes per brand.
- **Match each site's *feel*, not pixel‑copy it:** font, primary/accent colors, corner radius, and
  one bold brand surface (a colored header block) + brand‑tinted accents.
- **Three colors per brand** should be visibly present (e.g. Getronics = black + white + neon‑green).
- Verify every brand **with screenshots**, not assumptions.

---

## 1. The mechanism (framework‑agnostic)

1. The base app already has design tokens (colors/fonts/radii) exposed as CSS variables on `:root`
   (e.g. `--primary`, `--accent`, `--bg`, `--surface`, `--ink`, `--border`, …). Find them first.
2. Add a tiny `applyBrand(vars)` that does `el.style.setProperty(name, value)` for each entry, and
   call it **after** the base theme is applied. If the app can re‑apply the theme at runtime (e.g. a
   theme toggle), re‑apply the brand right after each re‑apply.
3. Each brand = `{ id, name, logo?, vars: Record<string,string> }`. Pick the active brand per build
   (separate app entry, env var, or `?brand=` — however the target app is structured).
4. Stamp `document.documentElement.setAttribute("data-brand", id)` so you can scope brand‑only CSS.

```ts
export interface Brand { id: string; name: string; logo?: string; logoAlt?: string; vars: Record<string,string>; }

export function applyBrand(vars: Record<string,string>, el = document.documentElement) {
  for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
}
// after base theme:
applyBrand(brand.vars);
document.documentElement.setAttribute("data-brand", brand.id);
```

If the target app uses a design system with its own variables (we used Astryx: `--color-accent`,
`--color-on-accent`, `--font-family-body/heading`, `--radius-element/container/inner`), include
those keys in the brand map too so the design‑system components restyle. Rename the keys below to
match the target app's actual token names — **the hex values are what matters.**

---

## 2. The three brand palettes (canonical — extracted from the live sites)

| Role | **Dedalus** | **Getronics** | **Läberit / SINASUITE** |
|---|---|---|---|
| Font | Montserrat | Helvetica Neue / Helvetica | Roboto (headings) |
| Primary | `#1d4f91` (blue) | `#111111` (black) | `#101f2d` (dark navy) |
| Primary hover | `#163b6e` | `#000000` | `#0a161f` |
| On‑primary | `#ffffff` | `#ffffff` | `#ffffff` |
| **Accent** | `#c5e86c` (lime) | `#02e600` (neon green) | `#e22658` (magenta‑rose) |
| Focus ring | `#1d4f91` | `#02e600` | `#1e73be` (link blue) |
| Page bg | `#eef2f6` | `#f6f6f6` | `#eef1f4` |
| Surface/cards | `#ffffff` | `#ffffff` | `#ffffff` |
| Ink/text | `#1a2740` | `#0a0a0a` | `#101f2d` |
| Border | `#dbe2ea` | `#e3e3e3` | `#d9dfe5` |
| Corner radius | 8px (round) | 8px (round) | 3–4px (sharp) |
| Header/masthead block | solid blue band | **kept white** (accents only) | black/navy band |
| Brand "feel" | bright, airy, rounded, blue + soft lime | stark white + black + neon‑green pop, outline buttons | high‑contrast black/white + rose, thin sharp |
| Sidebar chrome | blue `#1d4f91` + lime bar | near‑black `#0d0d0d` + green bar | navy `#0d1a26` + rose bar |

> Note: Getronics' header was intentionally left **white** (user preference); its brand color shows
> through the accent (neon‑green rail + Summary button + focus box). Dedalus and Läberit use a bold
> colored header block. Adapt to the target app's most prominent header surface.

---

## 3. Brand overlays (exact, copy‑paste reference)

These are the final maps from the reference project. **Keep the hex values; rename keys** to the
target app's tokens. Keys prefixed `--masthead-*` / `--brand-*` / `--side-*` are described in Part 4.

<details><summary><b>Dedalus</b></summary>

```ts
const MONTSERRAT = '"Montserrat", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
vars = {
  "--sans": MONTSERRAT, "--mono": MONTSERRAT, "--font-family-body": MONTSERRAT, "--font-family-heading": MONTSERRAT,
  "--primary": "#1d4f91", "--primary-hover": "#163b6e", "--on-primary": "#ffffff",
  "--accent": "#c5e86c", "--focus": "#1d4f91", "--color-accent": "#1d4f91", "--color-on-accent": "#ffffff",
  "--bg": "#eef2f6", "--surface": "#ffffff", "--inset": "#f2f5f9", "--hover": "#eef2f6",
  "--border": "#dbe2ea", "--border-strong": "#c7d1dd", "--divider": "#e6ecf2",
  "--ink": "#1a2740", "--text": "#26364f", "--text-muted": "#5b6b82",
  "--side-bg": "#1d4f91", "--side-active-bar": "#c5e86c", "--side-active-bg": "rgba(255,255,255,0.10)",
  "--side-logo-tile": "#c5e86c", "--side-name": "#eef4fb", "--side-nav": "#b7c8de",
  "--side-nav-active": "#ffffff", "--side-avatar-bg": "#2c5c9c",
  "--masthead-bg": "linear-gradient(180deg, #1d4f91, #16436e)", "--masthead-ink": "#ffffff",
  "--masthead-sub": "rgba(255,255,255,0.74)", "--masthead-eyebrow": "rgba(255,255,255,0.60)",
  "--masthead-divider": "rgba(255,255,255,0.18)", "--masthead-border": "#0f3059",
  "--brand-rail": "#c5e86c", "--masthead-accent": "#c5e86c", "--masthead-on-accent": "#16375f",
  "--masthead-chip-bg": "rgba(255,255,255,0.12)", "--masthead-chip-border": "rgba(255,255,255,0.28)", "--masthead-chip-ink": "rgba(255,255,255,0.90)",
  "--r-card": "8px", "--r-control": "8px", "--r-chip": "8px", "--r-panel": "10px",
  "--radius-element": "8px", "--radius-container": "10px", "--radius-inner": "6px",
};
```
</details>

<details><summary><b>Getronics</b></summary>

```ts
const HELVETICA = '"Helvetica Neue", Helvetica, Arial, "Segoe UI", sans-serif';
vars = {
  "--sans": HELVETICA, "--mono": HELVETICA, "--font-family-body": HELVETICA, "--font-family-heading": HELVETICA,
  "--primary": "#111111", "--primary-hover": "#000000", "--on-primary": "#ffffff",
  "--accent": "#02e600", "--focus": "#02e600", "--color-accent": "#111111", "--color-on-accent": "#ffffff",
  "--bg": "#f6f6f6", "--surface": "#ffffff", "--inset": "#f2f2f2", "--hover": "#eeeeee",
  "--border": "#e3e3e3", "--border-strong": "#cfcfcf", "--divider": "#ededed",
  "--ink": "#0a0a0a", "--text": "#141414", "--text-muted": "#697377",
  "--side-bg": "#0d0d0d", "--side-active-bar": "#02e600", "--side-active-bg": "rgba(2,230,0,0.12)",
  "--side-logo-tile": "#02e600", "--side-name": "#ffffff", "--side-nav": "#b0b0b0",
  "--side-nav-active": "#02e600", "--side-avatar-bg": "#1f1f1f",
  // header kept WHITE — brand shows via accents only:
  "--brand-rail": "#02e600", "--masthead-accent": "#02e600", "--masthead-on-accent": "#0a0a0a",
  "--r-card": "8px", "--r-control": "8px", "--r-chip": "8px", "--r-panel": "10px",
  "--radius-element": "8px", "--radius-container": "10px", "--radius-inner": "6px",
};
```
</details>

<details><summary><b>Läberit / SINASUITE</b></summary>

```ts
const ROBOTO = '"Roboto", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
vars = {
  "--sans": ROBOTO, "--mono": ROBOTO, "--font-family-body": ROBOTO, "--font-family-heading": ROBOTO,
  "--primary": "#101f2d", "--primary-hover": "#0a161f", "--on-primary": "#ffffff",
  "--accent": "#e22658", "--focus": "#1e73be", "--color-accent": "#101f2d", "--color-on-accent": "#ffffff",
  "--bg": "#eef1f4", "--surface": "#ffffff", "--inset": "#f4f6f8", "--hover": "#eef1f4",
  "--border": "#d9dfe5", "--border-strong": "#c3ccd4", "--divider": "#e5eaef",
  "--ink": "#101f2d", "--text": "#1c2b3a", "--text-muted": "#5a6b7b",
  "--brand-header-bg": "#101f2d", "--brand-header-border": "#101f2d", "--brand-logo-height": "48px",
  "--side-bg": "#0d1a26", "--side-active-bar": "#e22658", "--side-active-bg": "rgba(226,38,88,0.14)",
  "--side-logo-tile": "#e22658", "--side-name": "#eef2f6", "--side-nav": "#a9b6c2",
  "--side-nav-active": "#ffffff", "--side-avatar-bg": "#1c3550",
  "--masthead-bg": "linear-gradient(180deg, #16283a, #0c1826)", "--masthead-ink": "#ffffff",
  "--masthead-sub": "rgba(255,255,255,0.72)", "--masthead-eyebrow": "rgba(255,255,255,0.56)",
  "--masthead-divider": "rgba(255,255,255,0.14)", "--masthead-border": "#0a141f",
  "--brand-rail": "#e22658", "--masthead-accent": "#e22658", "--masthead-on-accent": "#ffffff",
  "--masthead-chip-bg": "rgba(255,255,255,0.10)", "--masthead-chip-border": "rgba(255,255,255,0.24)", "--masthead-chip-ink": "rgba(255,255,255,0.88)",
  "--r-card": "4px", "--r-control": "4px", "--r-chip": "3px", "--r-panel": "5px",
  "--radius-element": "4px", "--radius-container": "5px", "--radius-inner": "3px",
};
```
</details>

---

## 4. Wiring it into the target app

### 4a. Map tokens
Open the target app's theme/token file. For each concept below, find its variable and add the brand
override. If a concept doesn't exist in the target app, skip it.

- Interactive: `primary`, `primary-hover`, `on-primary`, `accent`, `focus`
- Canvas: `bg`, `surface`, `inset`/`hover`, `border`, `border-strong`, `divider`
- Text: `ink`, `text`, `text-muted`
- Radii: card/control/chip/panel (round for Dedalus/Getronics, sharp for Läberit)
- Fonts: body + heading (load Montserrat/Roboto via a Google Fonts `<link>`; Helvetica is system)
- Design‑system tokens if present (e.g. `--color-accent`, `--radius-*`)

### 4b. Brand the biggest header surface ("masthead‑band" technique)
Pick the app's most prominent top bar/header. Make its **background, text, and dividers** read from
new vars **with fallbacks to the existing tokens**, so unbranded/base stays identical:

```css
.header      { background: var(--masthead-bg, /* existing default */);
               border-bottom: 1px solid var(--masthead-border, var(--border-strong)); }
.title       { color: var(--masthead-ink, var(--ink)); }
.subtitle    { color: var(--masthead-sub, var(--text-muted)); }
.eyebrow,.kpiLabel { color: var(--masthead-eyebrow, var(--text-faint)); }
.divider     { border-color: var(--masthead-divider, var(--divider)); }
/* any thin brand "rail"/underline/pulse dot: */
.rail        { background: var(--brand-rail, /* existing accent */); }
```
Dedalus/Läberit set `--masthead-bg` to a solid brand band → the header text must flip to white (the
`--masthead-ink/sub/eyebrow/divider` values do this). Getronics leaves `--masthead-bg` unset → header
stays light; only `--brand-rail` + `--masthead-accent` show brand color.

Header controls (buttons on the band): give them a chip treatment that defaults to the app's normal
look and becomes translucent‑white on a dark band:
```css
background: var(--masthead-chip-bg, /* normal */);
border: 1px solid var(--masthead-chip-border, /* normal */);
color: var(--masthead-chip-ink, /* normal */);
```
A "primary"/toggle button that must pop on the band: `background: var(--masthead-accent, var(--primary)); color: var(--masthead-on-accent, var(--on-primary));`

### 4c. Sidebar/nav chrome
If the app has a sidebar, override `--side-bg`, `--side-active-bar` (the active‑item accent), etc. as
in the maps above.

---

## 5. Logos (use the SAME files)

The processed logos already exist in the reference project — **reuse them verbatim** so the branding
is identical. Copy into the target app's static/served dir (e.g. `public/`) per brand:

```
<reference>/apps/dedalus/public/logo.png    → <target>/apps/dedalus/public/logo.png
<reference>/apps/getronics/public/logo.png  → <target>/apps/getronics/public/logo.png
<reference>/apps/laberit/public/logo.png    → <target>/apps/laberit/public/logo.png
# originals (untrimmed) are kept alongside as logo-original.png — copy them too as a backup.
```

These PNGs are already **trimmed to the mark + background keyed to transparent** so they fill the box.
If you only have the raw originals, re‑run this (needs Python + Pillow):

```python
# trim uniform margins + key the background to transparent; keeps a backup.
from PIL import Image
import numpy as np, shutil, os
def process(path, keep_tile=False, pad=5):
    orig = path.replace("logo.png","logo-original.png")
    if not os.path.exists(orig): shutil.copyfile(path, orig)
    im = Image.open(orig).convert("RGBA"); a = np.asarray(im).astype(int)
    H,W = a.shape[:2]; bg = a[0,0,:3]
    dist = np.abs(a[:,:,:3]-bg).max(2)
    if keep_tile:                      # keep a solid tile (e.g. white text on navy): don't touch alpha
        mask = dist>28
    else:                              # key the background to transparent
        a[dist<=34,3]=0; mask = a[:,:,3]>16
    ys,xs = np.where(mask); l,r,t,b = xs.min(),xs.max(),ys.min(),ys.max()
    l=max(0,l-pad); t=max(0,t-pad); r=min(W-1,r+pad); b=min(H-1,b+pad)
    Image.fromarray(a.astype('uint8'),"RGBA").crop((l,t,r+1,b+1)).save(path)
# Getronics + Dedalus: transparent. Läberit: white wordmark → also transparent, but see 5a.
```

### 5a. Läberit logo needs a dark backing
The Läberit wordmark is **white**, so it only reads on a dark header. Two options (we used the first):
1. Set the logo/header area background to the tile navy `#101f2d` (vars `--brand-header-bg` +
   `--brand-header-border`) so the transparent white logo sits on brand navy seamlessly.
2. Or use `logo-original.png` (the dark navy tile with the wordmark baked in) on a light header.

### 5b. Render + fallback
Show the brand logo where the app's app‑name/mark lives, with a graceful fallback:
```tsx
brand?.logo && !broken
  ? <img src={brand.logo} alt={brand.logoAlt ?? brand.name} onError={()=>setBroken(true)} className="brandLogo"/>
  : <DefaultAppMark/>
```
```css
.brandLogo { height: var(--brand-logo-height, 56px); width:auto; max-width:100%;
             object-fit:contain; object-position:center; display:block; }
.brandHeader { display:flex; align-items:center; justify-content:center; padding:8px 16px;
               background: var(--brand-header-bg, transparent);
               border-bottom:1px solid var(--brand-header-border, var(--border)); }
```
`--brand-logo-height` lets a wider wordmark (Läberit) be sized down per brand (we used 48px vs 56px).

---

## 6. Remove the day/night (dark mode) toggle

- Delete the toggle control from the header and any command‑palette "toggle dark mode" entry.
- Remove the now‑unused `theme` state / `onToggleTheme` plumbing (watch for unused‑var lint if the
  project has `noUnusedLocals`).
- Force light at init and **ignore any saved `dark` preference** so no one is stuck in dark:
  `applyTheme("light")` unconditionally (don't read `localStorage.theme`).
- Keep any unrelated toggles (e.g. language EN/ES) untouched.

---

## 7. Verify (required)

For each brand, run its build/dev server and **screenshot**:
- Header shows the right brand block/accents and the correct logo, filling its box.
- Primary buttons, active nav item, focus states, and any "accent" surfaces use the brand accent.
- Font is applied (Montserrat/Roboto actually loaded).
- No dark‑mode toggle remains; app is light.
- Base/unbranded build is visually unchanged (all new vars have fallbacks).

Then `tsc --noEmit` (or the app's typecheck/lint) must be clean.

---

## Appendix A — re‑extract a site's palette (only if you need to re‑derive)

Load the brand site in a browser and run (area‑weighted dominant colors + fonts + button style):

```js
() => { const f={}, bump=c=>{ if(!c||c==='rgba(0, 0, 0, 0)'||c==='transparent')return; f[c]=(f[c]||0)+1; };
  for (const el of [...document.querySelectorAll('*')].slice(0,4000)) {
    const s=getComputedStyle(el), r=el.getBoundingClientRect();
    const w=Math.round(Math.max(1,r.width*r.height)/5000);
    for(let i=0;i<w;i++) bump(s.backgroundColor); bump(s.color); }
  const btn=document.querySelector('a.button,.btn,button,[class*="btn"],[class*="cta"]');
  return { top:Object.entries(f).sort((a,b)=>b[1]-a[1]).slice(0,18),
    button: btn && {bg:getComputedStyle(btn).backgroundColor,color:getComputedStyle(btn).color,radius:getComputedStyle(btn).borderRadius,font:getComputedStyle(btn).fontFamily},
    bodyFont:getComputedStyle(document.body).fontFamily,
    hFont:(h=>h&&getComputedStyle(h).fontFamily)(document.querySelector('h1,h2')) }; }
```
Reference site URLs:
- Dedalus: https://www.dedalus.com/spain/en/our-solutions/your-domain-of-interest/hospital-clinical-solutions/
- Getronics: https://www.getronics.com/industry/healthcare
- Läberit/SINASUITE: https://www.laberit.com/en/sinasuite-his/

---

## Appendix B — reference implementation files (in `MedicalTimelineDemo`)

Look at these for a concrete example of every step:
- Overlay mechanism: `packages/core/src/theme/applyTokens.ts` (`applyBrand`), `theme.ts` (`Brand`, `getBrand`, `initTheme`)
- Brand maps: `apps/{dedalus,getronics,laberit}/src/brand.ts`
- Brand entry: `apps/<brand>/src/main.tsx` (`initTheme(brand)`)
- Masthead‑band vars in use: `packages/core/src/components/Masthead.module.css` + `Masthead.tsx`
- Logo render + header bar: `packages/core/src/components/PatientList.tsx` + `PatientList.module.css` (`.brand`, `.brandLogo`)
- Logos: `apps/<brand>/public/logo.png` (+ `logo-original.png`)

**Deliverable checklist:** ☐ 3 brand maps wired ☐ header block/accents per brand ☐ same 3 logos in place & filling their box ☐ Läberit dark backing ☐ dark‑mode toggle removed ☐ screenshots for all 3 ☐ typecheck clean.
