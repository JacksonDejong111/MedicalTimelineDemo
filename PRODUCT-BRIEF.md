# Product Brief — "Patient Timeline" clinical dashboard

> **Purpose of this file:** a single, self-contained description of the product — every feature, who
> it's for, why each part matters, and how it could be monetized/marketed — written to be fed to an AI
> as context. Working title is "Patient Timeline"; there is no final product name yet.
>
> **Honesty flag for the AI reading this:** this is a **front-end visual prototype** (React + TypeScript
> + Vite). It has **no backend, no database, no authentication, and no live EHR integration**. All data
> is loaded/parsed client-side. Treat integration, security, and "platform" claims below as **roadmap**,
> not shipped capability. Any monetization is therefore future-state; today's asset is a high-fidelity,
> demo-ready pitch product.

---

## 1. One-paragraph summary

Patient Timeline is a single-screen clinical dashboard that compiles a patient's **entire medical
history into one instantly-readable, interactive horizontal timeline** — diagnoses, medications, labs,
imaging, procedures, immunizations, visits and milestones — so a clinician can open any patient and
grasp their whole story in seconds instead of scrolling through fragmented EHR tabs. It pairs a visual
"age-ruler" timeline with a sortable data table, a live vitals "instrument" header, specialty/role
pre-filtering, a plain-language "what's happening in this time window" summary, and a governed
edit/audit surface — and it ships as a **theming engine that reskins to match each hospital's existing
health-IT system** (demonstrated as Dedalus, Getronics, and Läberit/SINASUITE editions).

---

## 2. Product category & positioning

- **Category:** clinical data-visualization / point-of-care summarization layer; a "patient history at a
  glance" view that sits on top of (or inside) an EHR/HIS.
- **Not** a full EHR, not a billing system, not a scheduler. It is the **read + light-governed-edit
  summary surface** — the 30-second orientation view a clinician needs before/at a visit.
- **Wedge:** EHRs store everything but present it poorly; the timeline is the thing they're worst at.

---

## 3. Who it's for

**Users (who touches it):**
- **Physicians / specialists** — pull up a patient before or during a consult; filter to their specialty.
- **Primary care / GPs** — the whole-life longitudinal view is most valuable where continuity matters.
- **Nurses & care coordinators** — work-queue triage (who needs attention, overdue screenings).
- **Locums / on-call / ED** — rapid orientation to an unfamiliar patient.
- **Multidisciplinary teams / tumor boards** — a shared, scannable chronology.

**Buyers (who pays):**
- Hospital/clinic **CMIO / CIO / Head of Digital**, department heads, private clinic groups.
- **HIS/EHR vendors** (Dedalus, Cerner/Oracle, Epic, Getronics-integrated sites, Läberit/SINASUITE) as an
  OEM/embedded module or marketplace app.

---

## 4. The problem & why it matters

- A patient's record is scattered across EHR tabs (labs here, meds there, notes elsewhere); building a
  mental chronology is slow and error-prone.
- Clinicians spend a large share of visit time **hunting for context** rather than with the patient.
- Missed context → missed drug interactions, duplicated tests, overlooked overdue screenings, worse care.
- A **single chronological picture** reduces cognitive load, surfaces gaps, and speeds decisions —
  directly tied to safety, throughput (patients/day), and clinician burnout.

---

## 5. Complete feature inventory

### 5.1 The timeline — "Recent Focus + Age Ruler" (the centerpiece)
- **Three stacked bands over one shared time axis:**
  1. **Point-event band** — one-off events (labs, imaging, procedures, immunizations, visits,
     milestones, treatments) as icon chips.
  2. **Span band** — ongoing conditions & medications as horizontal duration bars ("industry-grade"
     gradient bars with start/end, a "continues before window" cue, and per-course styling).
  3. **Whole-life age ruler** (bottom) — the patient's entire lifespan on one faint line with **dual
     ticks: age decades above, calendar year below**, and a **draggable/resizable focus box** that acts
     as a zoom lens (bigger box = more life in view, smaller = zoom in).
- **Windowing/navigation:** drag the focus box to pan, resize to zoom, click the ruler to jump;
  **pinch-to-zoom** and **grab-to-pan** directly on the chart; on-screen **zoom-in/out + recenter**
  buttons; adaptive tick granularity (years → months → weeks as you zoom).
- **Auto-fit default window** — opens framed to the patient's actual data cluster (sparse patients open
  zoomed-in; rich patients frame their whole clinical history) instead of a fixed range.
- **Future horizon** — the axis extends ~5 years past today so scheduled/upcoming items (follow-ups,
  due screenings) are visible, not clipped.
- **Dense-event clustering** — when many one-off events stack up, they **merge into a single labeled
  cell with a count badge**; click to **expand into a dated vertical list** (exact dates, earliest→latest)
  connected by a leader line.
- **Medication dose changes** render as **one continuous segmented bar** (a dose change is not a stop),
  with ↑/↓ markers; discrete refills/short courses render as clean individual pills; long courses show
  dose eras.
- **Category identity by icon + color** — 9 hand-drawn category icons (diagnosis, medication, bloodwork,
  treatment, procedure, imaging, immunization, visit, milestone) used on chips, lanes, bars and legend.
- **Empty-state honesty** — if a window truly has no events, it says so; the span band collapses to give
  point events room when a patient has no conditions/meds.

### 5.2 The Register — sortable data table (companion view)
- A **Chart | Register toggle** flips the same data into a real HTML `<table>`: **Date · Age · Type ·
  Event · Result/Status · In-life** columns.
- **Sortable** by any column, **Ctrl-F findable**, keyboard-navigable, screen-reader friendly, and
  print-friendly — everything the visual chart is bad at (exact values, sequential scanning, a11y).
- **Text-labeled status badges** (Scheduled/Due/Overdue) that don't rely on color alone (color-blind safe).
- Respects the exact same filters as the chart; row click opens the same detail panel.

### 5.3 The instrument masthead — live "clinical monitor" header
- A patient-monitor-style header: **name/age/lead problem**, an ambient **ECG baseline**, and **KPI
  tiles**: ACTIVE problems, current MEDS, OVERDUE items.
- **Live vital channels** (Blood pressure, HbA1c, eGFR, and others) with mini **trend sparklines**.
- **Time-travel / replay** — the values reflect the date at the right edge of the timeline window, so
  scrubbing back in time shows the patient's state *as of then* ("REPLAY · AS OF …" vs "LIVE").
- **Cross-highlight** — hovering a vital channel locates it on the timeline.

### 5.4 Patient work-queue (left sidebar)
- Searchable/filterable patient list with **triage sorting** ("Needs attention", last seen, name) and
  quick filters (**Care gaps, Overdue screening, Recently discharged**, sex, age band).
- Per-patient **overdue badge** so the queue reads like a work list, not just a directory.

### 5.5 "Set up your view" gate (role/specialty pre-filter)
- A modal shown before the chart (and re-openable anytime) so a clinician **pre-narrows the record**:
  choose an **Area of care / specialty** and which **event types** to show, with a live "showing N of M
  events" count. "Show everything" or "View timeline" to proceed. Rationale: a cardiologist rarely wants
  every dermatology note.

### 5.6 Filtering (shared across chart, register, summary)
- **Specialty/department filter** — 15 hospital departments (cardiology, nephrology, radiology, etc.),
  derived heuristically per event (category + body region + keyword rules).
- **Category chips**, **free-text search**, and **body-region** filtering.
- Filters **remove** non-matching events (lanes reflow) rather than just dimming them — the view stays
  focused on what's relevant.

### 5.7 "Activity in view" summary (right panel)
- A **deterministic, rule-based ~3-sentence plain-language summary** of the patient's activity **within
  the current timeline window and active filters** — period + volume, top categories, and activity level
  (e.g. "Between Aug 2003 and Sep 2026, this patient has 37 events in view. These are mostly lab tests
  (10), visits (9) and immunizations (7). Overall a light-activity period, including 4 diagnoses…").
- **Not AI/hallucinated** — every number traces back to the record; recomputes live on pan/zoom/filter.
- The right panel also shows a **patient snapshot** (blood type, provider, last seen, overdue item,
  active problems, current medications).

### 5.8 Detail panel + governed edit & audit surface
- Clicking any event slides in a **detail panel** with full information.
- A **clinical-governance edit model** (mockup of real EHR governance): the record is treated as a
  **legal, auditable document** — **append + amend-with-attribution, never silent overwrite or hard
  delete.** Objective source data (labs/imaging) is **read-only** ("🔒 read-only · Laboratory"); meds can
  be dose-adjusted/discontinued; diagnoses resolved; anything can be annotated or flagged
  "entered-in-error" (retract, not delete).
- Every change is **attributed to the acting clinician and written to an append-only audit trail**
  shown in the panel. A dose adjustment **reflects live on the medication bar** in the timeline.

### 5.9 Allergy banner
- A persistent **allergy alert strip** at the top (e.g. "Allergies: Penicillin") — safety context that
  should never be buried.

### 5.10 Bilingual (English / Spanish)
- Full **EN/ES toggle**. Because the demo data originates from a Spanish clinic, there's a clinical
  translation layer (specialty names, drug names + doses, note text) so the same record reads natively in
  either language. Everything (timeline, register, detail panel, search, summary) follows one language switch.

### 5.11 Multi-brand theming ("fits your existing system")
- The entire UI is driven by design tokens (CSS variables), so a **"brand" is a single overlay file** —
  colors, fonts, radii, sidebar chrome, header treatment, logo, favicon.
- Ships as **four editions from one codebase**: a neutral base plus **Dedalus, Getronics, and
  Läberit/SINASUITE** skins, each matched to that vendor's real palette, typography, and logo. This is a
  **sales/GTM asset**: it demonstrates the product dropping natively into a hospital's existing
  health-IT look, and reskinning to a new brand is a few-hour job (documented in `RESKIN-PLAYBOOK.md`).

### 5.12 Data model & ingestion (prototype)
- Rich, typed event model spanning **9 categories**, with values/units, status (scheduled/due/overdue),
  durations, dose segments, and body regions.
- Demonstrated ingesting **real, messy clinic exports** (relational CSVs: appointments, prescriptions,
  services) and **aggregating >1,800 rows/patient** into a coherent timeline (roll-ups, course bars,
  vaccine detection from prescription products, category-refinement rules) — proof it can handle real
  operational data, not just hand-authored fixtures.

### 5.13 Accessibility & polish
- Keyboard navigation, screen-reader-friendly table, **color-blind-safe** status (text + color),
  contrast-audited accents (e.g. an accessible focus ring), configurable UI density (defaults to a
  zoomed-out "see more at once" scale), light theme.

---

## 6. Representative use cases

- **Pre-visit orientation (30 seconds):** GP opens a returning patient, sees the whole history framed,
  reads the "activity in view" summary, spots an overdue screening in the future-horizon band.
- **Specialist focus:** a cardiologist uses "Set up your view" → Cardiology; the chart shows only
  cardiac-relevant conditions, meds and labs, with BP trend in the header.
- **Medication reconciliation:** the segmented med bars show what was started/stopped/dose-changed and
  when — at a glance, across years.
- **ED / locum rapid intake:** an unfamiliar patient becomes legible in seconds; allergy banner is
  front-and-center.
- **Care-gap triage:** a nurse works the "Needs attention / Overdue screening" queue.
- **Audit / medico-legal:** every correction is attributed and logged; source labs are provably read-only.
- **Tumor board / MDT:** a shared, scannable chronology instead of narrating from scattered tabs.

---

## 7. Why it matters (value drivers → what a buyer cares about)

- **Time saved per encounter** → more patients/day, less after-hours charting (burnout).
- **Safety** → fewer missed interactions, duplicated tests, or overlooked overdue care.
- **Adoption-friendly** → reskins to look native inside the hospital's current HIS (low change-management
  friction; it feels like part of the system they already bought).
- **Governance-ready framing** → append-only audit + read-only source data speaks the language of
  compliance/medico-legal review.
- **Low-footprint** → a visualization layer on top of existing data, not a rip-and-replace EHR.

---

## 8. Differentiation

- EHRs (Epic/Cerner/Oracle, Dedalus, etc.) have timelines that are afterthoughts; this is a **purpose-built,
  genuinely legible chronology** with clustering, dose-era bars, future horizon, and a live window summary.
- **Dual chart + table** with shared filters (visual *and* exact-value/audit-grade).
- **Deterministic** in-view summaries (traceable, not hallucinated) — important for clinical trust.
- **White-label theming** as a first-class capability, not a project.

---

## 9. Monetization (future-state; needs backend + integration first)

Healthcare software is **licensed, not ad-supported** — do not attempt consumer-style advertising/ads.
Realistic revenue models:

1. **B2B SaaS subscription** — per-clinician/seat/month, or per-facility tiers. Simplest, scalable.
2. **Enterprise/site license** — annual per-hospital or per-clinic-group, volume-based.
3. **OEM / embedded module** — license the timeline to an **EHR/HIS vendor** (Dedalus, Läberit, Getronics
   integrators, Oracle Health, Epic marketplace) as an embedded "history view." The multi-brand theming
   already makes this credible. Rev-share or per-seat via the partner's channel.
4. **Marketplace app** — list in EHR app stores (e.g. Epic's, FHIR/SMART-on-FHIR app galleries) with
   per-install or per-seat pricing.
5. **Tiered features** — base timeline free/cheap; premium tiers add analytics, cohort/population views,
   AI summaries, integrations, audit exports.
6. **Professional services** — integration, data-mapping, and custom skinning as paid onboarding.
7. **Pilot-to-contract** — paid pilots that convert to enterprise deals (standard health-IT sales motion).

**Sequencing:** none of this is sellable until there's a secure backend, real EHR/FHIR integration, and
compliance (see §11). The near-term "monetizable" asset is the **pitch/demo itself** to win pilots and
partner conversations.

---

## 10. Go-to-market & "advertising" (B2B, not consumer ads)

- **Channel/OEM partnerships** — the strongest path: get embedded in or endorsed by an existing HIS
  vendor; the brand-matched editions are the door-opener demo.
- **Clinical champions / KOLs** — win a respected physician or CMIO who evangelizes internally.
- **Paid pilots & case studies** — quantify time-saved and safety wins; case studies are the real "ads."
- **Conferences & trade** — HIMSS, HLTH, regional health-IT and specialty society meetings; live demos.
- **Targeted B2B outreach** — LinkedIn/thought-leadership aimed at CMIOs/CIOs/Heads of Digital; webinars.
- **Standards credibility** — SMART-on-FHIR / HL7 FHIR compatibility messaging; interoperability is the
  buying committee's checkbox.
- **Regulatory/security trust signals** — HIPAA/GDPR posture, audit trail, data-residency; these *are*
  the marketing in healthcare.
- **NOT** appropriate: Google/Meta consumer ads, ad-supported "free" tiers monetized by data, or anything
  that touches patient data for advertising — a compliance non-starter.

---

## 11. Current status, limitations & blockers (be explicit with any AI)

- **Prototype only:** front-end, in-memory; **no backend/DB/auth/real-time integration.**
- **PHI risk:** the demo currently renders real (pseudonymous) Spanish-clinic data from git-ignored
  CSVs; a production build inlines that data. **Must switch to synthetic data before any hosting/handout.**
- **No compliance yet:** HIPAA/GDPR, access control, encryption, audit *persistence*, and EHR integration
  are all unbuilt. Edit/audit is a UI mockup, not enforced server-side.
- **Heuristic data mapping:** specialty tagging and some category rules are best-effort on messy source
  data, not clinically validated.
- **Trademark note:** the Dedalus/Getronics/Läberit skins are **illustrative mockups** to show
  environment-fit, not endorsed partnerships or official integrations.

---

## 12. Roadmap hooks (natural next steps)

- Synthetic demo dataset → safe hosted demos per brand.
- Secure backend + **SMART-on-FHIR / HL7 FHIR** ingestion (real EHR data).
- Auth, RBAC, encryption, persistent audit; server-enforced edit governance.
- Extensible event model already supports adding new categories (e.g. a cognitive/dementia screening
  becomes one more timeline event type) — a hook for adjacent products/upsell.
- Population/cohort view, AI-generated (but source-grounded) narrative summaries, exportable reports.

---

### Quick fact sheet (for rapid AI grounding)
- **What:** interactive whole-history patient timeline dashboard (chart + table) with live vitals header,
  specialty pre-filter, in-view summary, and governed edit/audit.
- **Users:** clinicians (esp. specialists & primary care), nurses/coordinators, ED/locums.
- **Buyers:** hospital CMIO/CIO/dept heads; HIS/EHR vendors (OEM).
- **Edge:** legible chronology EHRs lack + native reskin to the buyer's existing system + traceable
  (non-hallucinated) summaries + audit-grade governance framing.
- **Stack:** React + TypeScript + Vite monorepo; 4 brand editions from one shared core; front-end only.
- **Money:** per-seat/site SaaS, OEM/embedded license, EHR marketplace, tiered premium, services.
- **Blocker to revenue:** needs backend + FHIR integration + compliance + synthetic-data swap.
