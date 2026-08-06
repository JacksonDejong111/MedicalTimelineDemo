# Handoff — Patient Timeline (4 branded versions)

A front‑end prototype: a patient medical‑history **timeline dashboard**, delivered as **four skins of
one shared codebase** — a neutral base plus three hospital‑system brands (Dedalus, Getronics,
Läberit/SINASUITE). Everything lives in **one repository**; there is nothing to transfer four times.

- Repo: `github.com/NotSupr3macy/MedicalTimelineDemo`
- Stack: React 19 + TypeScript + Vite, npm **workspaces** monorepo. Front‑end only — **no backend,
  no API keys, no secrets** to hand over.

## Ownership / access
Because all four versions are this single repo, giving someone full authority = making them **Owner**
(transfer the repo to their account or a company GitHub Org) **or Admin** (repo → Settings →
Collaborators). See the "handoff path" the previous owner followed; no other systems are involved.

## Repository layout
```
packages/core/        @mt/core — ALL shared code (components, timeline, state, theme, data loader).
                      The four apps import this; a feature built here appears in all of them.
apps/base/            @mt/base      — neutral, unbranded build
apps/dedalus/         @mt/dedalus   — Dedalus skin      (blue + lime, Montserrat)
apps/getronics/       @mt/getronics — Getronics skin    (black/white + neon green, Helvetica)
apps/laberit/         @mt/laberit   — Läberit/SINASUITE (navy + rose, Roboto)
```
Each `apps/<brand>/src/brand.ts` is the ONLY per‑brand file: a CSS‑variable overlay (colors, fonts,
radii, logo). `apps/<brand>/public/logo.png` + `favicon.png` are that brand's art.

## Run it (Node 20+ required)
```bash
npm install                      # once, from the repo root — links all workspaces

# Dev (hot reload). Each prints its local URL in the terminal:
npm run dev -w @mt/base          # base      → http://localhost:5173
npm run dev -w @mt/dedalus       # Dedalus   → http://localhost:5174
npm run dev -w @mt/getronics     # Getronics → http://localhost:5175
npm run dev -w @mt/laberit       # Läberit   → http://localhost:5176

# Production builds (static output in apps/<brand>/dist):
npm run build:all                # base + all three brands
npm run preview -w @mt/dedalus   # serve a built app locally

npm run typecheck                # tsc --noEmit across the whole repo
```

## ⚠️ Data & PHI — read before running with real data or hosting
The dashboard can render either a small authored demo patient (Margaret Chen) or a roster derived from
**real clinic data**. The real data are three CSV exports that are **git‑ignored and NOT in this repo**:
```
packages/core/src/data/appointmentsListExport.csv
packages/core/src/data/receipesListExport.csv
packages/core/src/data/servicesListExport.csv
```
- Without those files present, the app **falls back to the authored demo patient** and runs fine.
- Those CSVs are **PHI**. Do not commit them, do not host a build made with them (a production build
  **inlines** them into the JavaScript bundle), and only transfer them over a secure/encrypted channel.
- **Recommended before any external demo/hosting:** replace the real data with a **synthetic roster**
  so the app carries zero PHI. Entry point: `packages/core/src/data/realFixtures.ts`
  (`TARGET_IDS` + the CSV parser). See `DEPLOY.md` for the hosting gate.

## Branding note (for the recipient)
The Dedalus / Getronics / Läberit names, colors, and logos are used to show how the product would look
**inside each vendor's environment**. Treat these as **illustrative mockups**, not an endorsed
partnership or official integration.

## Related docs
- **`DEPLOY.md`** — how to build & host each version, and the PHI gate that blocks hosting until data
  is synthetic.
- **`RESKIN-PLAYBOOK.md`** — the exact process (palettes, logos, scripts) to reskin *another* product
  for these same three brands.
- **`CLAUDE.md` / memory** — project context notes.

## Suggested next steps (from the prior owner)
1. **Synthetic‑data swap** — the one change that makes the repo fully PHI‑free and unlocks hosted demos.
2. Host the four builds (per `DEPLOY.md`) once data is synthetic.
3. Accessibility polish (a first pass on color contrast is already done — see the Getronics focus ring).
