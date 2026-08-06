# Deploying the demo apps

Four apps build independently from one shared core: `@mt/base`, `@mt/dedalus`, `@mt/getronics`,
`@mt/laberit`. Each produces a static site (Vite) that can be hosted anywhere static files are served.

## 🚨 STOP — do not host a build that contains real patient data

The current builds **inline the real Spanish‑clinic CSVs into the JavaScript bundle** (the bundle is
~1.2 MB and contains thousands of real patient IDs). Hosting any of these `dist/` folders publishes
**PHI** to the internet — a GDPR/privacy breach.

**Gate:** replace the runtime data source with a **synthetic roster** (fabricated patients) *before*
running `build:all` for anything that will be hosted or handed out. See the reference data loader at
`packages/core/src/data/realFixtures.ts` and the git‑ignored CSVs it reads. Until then, only demo
locally from the dev server on a trusted machine.

`dist/` is git‑ignored at every level, so builds are never committed — but a *hosted* build is still
a publication. The gate above is about hosting/handout, not about git.

## Build

```bash
npm install
npm run build:all          # base + all three brands
# or individually:
npm run build:dedalus      # → apps/dedalus/dist
npm run build:getronics    # → apps/getronics/dist
npm run build:laberit      # → apps/laberit/dist
npm run build:base         # → apps/base/dist
```

Each `apps/<brand>/dist/` is a self‑contained static bundle (`index.html` + `assets/`). Preview a
build locally with `npm run preview -w @mt/<brand>`.

## Host (once data is synthetic)

Each app is a single‑page static site with **no server and no client‑side routing**, so any static
host works (Netlify, Vercel, Cloudflare Pages, S3+CloudFront, GitHub Pages, an internal nginx, …).

**Recommended:** deploy each brand to **its own site/subdomain** (e.g. `dedalus.<demo>.com`) with the
publish directory set to `apps/<brand>/dist` and build command `npm run build:<brand>`. With a
site‑root deploy, no config changes are needed — Vite's default `base: "/"` is correct.

**If instead you serve them under sub‑paths of one domain** (e.g. `…/dedalus/`), set `base` per app in
`apps/<brand>/vite.config.ts`:
```ts
export default defineConfig({ base: "/dedalus/", /* … */ });
```
and rebuild. (Only needed for the sub‑path layout.)

### Example: Netlify (per brand)
- Base directory: repo root
- Build command: `npm run build:dedalus`
- Publish directory: `apps/dedalus/dist`
- Repeat as separate sites for getronics / laberit / base.

## Pre‑launch checklist
- ☐ Synthetic data in place (no real CSVs reachable at build) — **required**
- ☐ `npm run typecheck` clean
- ☐ `npm run build:all` succeeds
- ☐ Each hosted URL: correct brand skin, logo, favicon; no console errors
- ☐ Confirm the bundle contains **no** real patient identifiers before publishing
