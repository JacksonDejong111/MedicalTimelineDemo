# Patient Timeline

A front-end **visual prototype** of a patient medical-history timeline dashboard for clinicians — a focused, whole-life view of a patient's diagnoses, medications, labs, procedures, and visits.

> ⚠️ **This is a mockup, not a clinical system.** It runs entirely in the browser off local, **synthetic fixture data** — there is no backend, API, authentication, database, or real patient data (no PHI). It is not FHIR/HL7-integrated and is not intended for clinical use.

## Features

- **Focus + Minimap timeline** — a detail window (default ~5 years) over a whole-life minimap, with a draggable/resizable focus box.
- **Condition & medication bars** — labelled span bars; medications with dose changes render as one continuous, segmented dose-era bar with change markers.
- **Category icons** — each event type is identified by a monochrome icon, reinforced by colour.
- **Specialty / department filter** — narrow the record to a service (cardiology, nephrology, radiology, …).
- **Clinician edit + audit surface** — a mock permissions model (annotate, adjust dose, discontinue, flag-as-error; read-only labs) with an in-memory audit trail.
- **Specialty-aware "AI brief"** — a deterministic synthesis engine that summarizes the record through the selected specialty lens with cited next-step flags, plus an experimental "grounded LLM" provider (stubbed — every claim is citation-verified against the record).
- Light / dark themes.

## Tech stack

- React 18 + TypeScript (strict)
- Vite
- CSS Modules + a design-token system (no UI framework)
- Runtime dependencies: `react`, `react-dom` only

## Getting started

```bash
npm install
npm run dev      # start the Vite dev server (http://localhost:5173)
```

Other scripts:

```bash
npm run build     # type-check (tsc -b) + production build
npm run preview   # preview the production build
npm run typecheck # type-check only
```

Requires Node.js ≥ 20.

## Data

All patients and events are hand-authored fixtures in [`src/fixtures/`](src/fixtures/). Dates are computed relative to "today" so the demo always looks current. Editing any fixture immediately changes what the dashboard renders.
