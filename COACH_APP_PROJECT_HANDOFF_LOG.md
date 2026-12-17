# Coaching Platform App — Master Project Data Log & AI Collaboration Handoff

**Last updated:** 17 December 2026 (10:00 UK) — synced to GitHub `Rhysbonner2503-art/nxg-coach` (`main`) from overnight build `db94549`  
**Founder / Product Owner:** Rhys Bonner (NexGen Coaching — UK bodybuilding, physique & posing coaching, `@rhysbonnerr`)  
**Privacy notice:** This document contains **zero real client data, zero client photos, zero personal health/financial data, and zero credentials or secrets**. All references below are strictly product specifications, architecture, verified public/educational datasets, and demo/test fixtures.

---

## 1. Executive Vision & Problem Statement

We are building a next-generation, mobile-first bodybuilding, physique and lifestyle coaching platform to replace **1FiT (`coach.1fit.com`)** and compete head-to-head with **Kahunas**, **MyCoachSchool**, and **TrueCoach** — designed first for NexGen Coaching, and architected from day one as a standalone, licensable SaaS platform ("the next big coaching app").

### Why 1FiT Is Being Replaced
1. **Desktop-only coach experience:** 1FiT is painful/unusable for coaches on a phone. Coaches live in the gym and on the move — reviewing check-ins, zooming physique photos side-by-side, adjusting macros/training, and replying to athletes must be effortless on a 390px phone screen as well as desktop.
2. **Cluttered, dated UI:** Too many buried tabs, clunky click-throughs, poor macro editing, and no modern recovery/biometric context.
3. **Missing high-retention bodybuilding & lifestyle features:** No menstrual cycle phase/water-retention context, no smart conditional meal-logging nudges, no effortless hydration + caffeine tracker, no native Oura Ring integration, no structured coach-only PED/ancillary protocol library, no built-in Knowledge Bank, and weak onboarding.

---

## 2. Brand Naming & Commercial Positioning

- **Current placeholder in code:** `Coach App` (centralised in `packages/shared/src/brand.ts` and `apps/client/app.json` for a one-step rename once chosen).
- **Rule:** Must **NOT** be named "NexGen Coaching App". Must be a short, modern, platform-grade brand name (like Whoop, Oura, Kahunas, 1FiT).
- **Name research completed (Dec 2026):**
  - **Zeno — DROPPED (High Risk):** Existing ZenoFit trainer app, Zeno fitness apps, live UK `ZENO` trademarks in Classes 9 & 41, `zeno.app` & `zeno.coach` taken.
  - **NXG Coach — CLEAR:** `nxg.coach`, `nxgcoach.com`, `nxgcoach.co.uk`, `nxgcoach.app` available (`nxg.app` and TikTok `@nxg` taken).
  - **Six pre-checked low-risk invented brand names:** **Lorvyn, Ulvio, Savro, Velvik, Talvik, Kovaro** — `.app`, `.coach`, `.fit`, and `get<name>.com` available on all 6; plain `.com` taken on all 6; no live UK/EU TMview clashes in Classes 9/41/44 (formal trademark attorney clearance recommended before spending on final branding).
- **Status:** Final brand name is an open founder decision.

---

## 3. Visual, Aesthetic & UX North Star

**Direct founder mandate:**
> *"Dark and sleek (like Whoop or Oura)"*  
> *"It needs to be the most luxurious app you've laid eyes on"*  
> *"Seamless, simple — Luxury"*

### Non-Negotiable Design Bar (Oura Ring / Whoop Standard)
- **NOT a generic dark developer dashboard.** No boxy flat cards, no harsh neon borders, no cramped tables, no walls of controls.
- **Typography:** Refined editorial + geometric pairing, generous hierarchy, tabular numerals for all weights/macros/biometrics, crisp uppercase micro-labels with wide letter-spacing.
- **Spacing & density:** Generous margins, calm breathing room, one primary focus per card, progressive disclosure for advanced coach controls.
- **Surfaces & depth:** Deep obsidian/charcoal canvas (`#0B0D10` / `#111418`), subtle ambient-glow layered cards, hairline translucent borders (`rgba(255,255,255,0.06)`), restrained gold/champagne or cool-emerald/amber status accents.
- **Data visualisation:** Smooth curved gradient area charts (weight, readiness, sleep, hydration), glowing Oura-style circular progress arcs/rings, tactile pill toggles, minimalist line icons.
- **Mobile-first coach desk (390×844 viewport parity):** Bottom thumb navigation bar (`Desk`, `Review`, `Chat`, `Athlete`, `More`), whole-word wrapping sub-tabs, 2-column side-by-side physique check-in photos on phone with tap-to-zoom lightbox, single-screen check-in review + feedback composer.
- **UK English throughout:** `programmes`, `fibre`, `optimise`, `litres`, `kg`, `stone`, UK date formats (`17 Dec 2026`).

---

## 4. Technical Architecture & Monorepo Map

### Stack
- **Web / Coach Desk & API:** Next.js (App Router, TypeScript, Server Actions + API routes), Tailwind / custom dark design tokens.
- **Client Mobile App:** Expo / React Native (`apps/client`), also exported as a web preview at `/phone` (`public/phone`) using automatic same-origin API URLs.
- **Database:** PostgreSQL schema with Supabase RLS migrations (`supabase/migrations/0001_schema_and_rls.sql`, `0002_storage.sql`) + local embedded **PGlite** (`.pglite`) for instant zero-config local/demo runs.
- **Testing:** Vitest (`packages/shared` + `packages/db`, now **72 passing tests**: 55 shared, 17 db, as of overnight build `db94549`).
- **Integrations (Adapter Pattern — Real Prod + Test-Mode Mock Adapters):**
  - Auth: Email/password, magic links (`/login/magic`), password reset (`/login/reset`), session cookies.
  - Media Storage: Signed 10-minute URLs (`/api/media/[id]`), 1600px image compression, 50 MB video uploads, ghost pose overlay.
  - Push Notifications: Expo Push adapter + scheduled jobs (`/api/jobs/chase`, smart meal-logging pushes).
  - Email: Resend / Postmark adapter.
  - Payments: Hosted **Stripe Web Checkout + Customer Portal + Webhook** (`/pay`, `/api/stripe/webhook`) — deliberately avoids Apple/Google 15–30% IAP fee.
  - Health & Wearables: Apple Health / Health Connect sync + **Oura Ring API v2** (OAuth + readiness, sleep, HRV, resting HR, steps, temperature deviation — queued in Phase 2).

### Repository & Branch Info
- **Repo:** `rhys-bonner/tmp-a8c9ddba239c49cd`
- **Active branch:** `cursor/coach-app-mvp-2d16`
- **Recent verified commits:**
  - `91c03bb` — Test-mode production integrations (auth, signed photo/video storage, ghost pose overlay, Expo push, Health sync, Resend/Postmark, Stripe Checkout/Portal/webhook, auto-chaser; 37 tests).
  - `560fc14` — Whoop/Oura dark UI overhaul + mobile-first coach desk + Athlete Home rings, Train logger with previous weights & 60/90/120/180s rest timer, Nutrition with calorie-matched swaps (41 tests).
  - `139249d` — 5 mobile/performance snag fixes: whole-word wrapping phone sub-tabs, 2-col side-by-side check-in photos on 390px phone with tap-to-zoom, fixed sticky client name offset, fixed `/clients/[id]/protocol` 96s hang/OOM down to ~370–606ms, fixed `/phone` same-origin API URLs (43 tests). *(Note: `139249d` was committed locally on the cloud dev VM pending a fresh Origin push token.)*

### Exact Monorepo File Map
```
.
├── app/                              # Next.js App Router (Coach Desk + APIs)
│   ├── (desk)/                       # Authenticated Coach Workspace
│   │   ├── check-ins/                # Check-in queue, insights, settings, reminders
│   │   ├── clients/ & clients/[id]/  # Roster, athlete overview, protocol, plans
│   │   ├── library/                  # foods/, exercises/, supplements/ (+ protocols/knowledge)
│   │   ├── templates/                # nutrition/, training/, check-ins/, supplements/
│   │   ├── messages/                 # Coach-athlete chat
│   │   ├── billing/ & prospects/     # Stripe billing & CRM prospects
│   │   ├── calendar/, resources/, import/, export/, settings/
│   ├── api/                          # [...path], media/[id], stripe/webhook, jobs/chase, import-sample
│   ├── login/ (magic, reset), pay/, preview/, privacy/, export/
├── apps/client/                      # Expo / React Native Athlete App
│   ├── app/(tabs)/                   # index (Home), plan (Nutrition), train, check-in, chat, profile
│   ├── app/                          # daily, foods, supplements, workout, notifications, settings, login, signup, privacy
│   ├── components/                   # rings.tsx, pose-capture.tsx, food-log.tsx, session-log.tsx, ui.tsx
│   └── lib/                          # api.ts, dates.ts, session.tsx, telemetry.ts, theme.ts
├── packages/shared/src/              # brand.ts, access.ts, dates.ts, engagement.ts, feedback.ts, live.ts, macros.ts, routes.ts, telemetry.ts (+ .test.ts)
├── packages/db/                      # data/foods.csv (162 verified foods), src/store.ts, live-store.ts, seed.ts, markers.ts, poses.ts, sign.ts (+ .test.ts)
├── migrations/                       # 001_users.sql through 015_supplement_plans.sql
├── supabase/migrations/              # 0001_schema_and_rls.sql, 0002_storage.sql
└── public/phone/                     # Exported web preview of Expo client app
```

---

## 5. Verified Databases & Domain Rules

### 5.1 Food Database & Nutrition Calculation Rules
- **162 verified UK foods** loaded in `packages/db/data/foods.csv`.
- **Strict domain rules:**
  - Meat weighed **raw**, grains/oats/rice weighed **dry**.
  - Chicken breast (raw): **24g P / 0g C / 1.1g F / 106 kcal per 100g**.
  - Whey Isolate default: **88g P / 2.5g C / 0g fibre per 100g** (until brand-specific entry chosen).
  - Never auto-convert servings to grams unless the source specifies exact gram weight.
  - When updating macros on an existing plan, preserve client food weights/amounts unless explicitly edited.
  - Supports **Training Day vs Rest Day** plans and **calorie/macro-matched food swaps**.

### 5.2 Exercise / Training Database
- **825 exercises** seeded, with workout logger showing previous session weights/reps and built-in **60s / 90s / 120s / 180s rest timer**.

### 5.3 UK Supplements Database (Being Built in Phase 1)
- **50+ UK bodybuilding & health supplements** across 6 categories (Foundational Health, Gut & Digestion, Performance & Intra-Workout, Sleep & Recovery, Organ Support, Electrolytes & Hydration) with searchable coach stack builder.
- **MANDATORY DEFAULT FOR EVERY CLIENT:** Every client automatically receives **Gut Health and Hydration Drink** in their **Supplements** section (Timing: *First thing in the morning on waking*):
  - `100ml warm water`
  - `Juice of half a lemon`
  - `50ml aloe vera juice`
  - `10g L-glutamine`
  - `1 tbsp apple cider vinegar (ACV)`

### 5.4 Coach-Only PED & Ancillary Compound Database (Being Built in Phase 1)
- Structured compound library (injectables, orals, peptides, ancillaries/AI/organ support, typical ester half-lives, mg/wk calculators, bloodwork marker flags).
- **STRICT SECURITY & PRIVACY RULE:** Coach-only visibility — enforced at API, RLS, and UI layers with automated tests proving clients can never query or view coach-only protocol notes/libraries unless explicitly shared.

### 5.5 Knowledge Bank (Extracted & Queued for Phase 2)
Built from Rhys's verified educational coaching sheets (zero personal data):
1. **Gut Health, Sleep & Biofeedback Guide**
   - Digestion evaluation via **Bristol Stool Chart**.
   - Motility & digestion tips (managing emotional/mental stress, overtraining/excessive stimulation).
   - **Morning Light & Cortisol Routine:** Morning outdoor sunlight (not blue light) to trigger healthy cortisol awakening response.
   - **Sleep & Stimulant Hygiene:** **No caffeine 7 hours before bedtime**; dim overhead/LED lights 2 hours pre-sleep; cool room (65–67°F / ~18–19°C), blackout curtains, zero night lights.
   - **Morning Testing Protocols:** Fasted Blood Glucose (hydrate ~30 oz water on waking, wait 25 mins, no exercise beforehand, wash & dry hands thoroughly); Morning Blood Pressure (hydrated, seated & relaxed, no caffeine before testing).
2. **Nutritional Guidance & "What Foods Do"**
   - Core rules & macro roles (Protein for tissue repair/growth, Carbohydrates as the master performance fuel, Fats for low-moderate intensity fuel & hormones).
   - **20 Specific Food Breakdowns:** Sweet Potatoes (phytochelatins/heavy metal binding), Cucumber (tannins/cell protection), Oatmeal (avenanthramides/blood flow), Whole Eggs (choline/acetylcholine), Brazil Nuts (ellagic acid & selenium for thyroid/glutathione), Salmon (EPA/DHA immune function), Kiwi (vitamin C, fibre, actinidin digestion), Cream of Rice & White Rice (manganese/easy digestion), Bananas (prebiotics for gut microbiome), Pears (fibre/flavonoids), Chicken (high leucine, low oxalates), Whey Protein (complete amino profile/MPS), Grape Seed Oil (polyphenols/IgA & IgG), Walnuts (ALA/insulin sensitivity), Beef (iron, zinc, B12/B6), Coconut Oil (lauric acid/MCT), Avocado (heart health/satiety/gut health), Dark Chocolate (iron, magnesium, zinc, copper), Goat's & Feta Cheese (calcium, B vitamins, minerals).
   - Practical flavour rule: use herbs, spices and seasonings to prevent diet fatigue.
3. **Approved Food Source Examples**
   - Categorised lists for Proteins, Carbs, Fats, Pre-Workout meal combos, and Post-Workout meal combos.

---

## 6. Feature Status Matrix

**Overall status:** All 3 overnight sprint phases (commits `0ef2ca9` Phase 1, `396b0ed` Phase 2, `db94549` Phase 3) are **COMPLETE**, with **72/72 automated tests passing** (55 shared, 17 db) and both desk and phone typechecks green.

### A. Built & Verified Before the Overnight Sprint (Commits `91c03bb`, `560fc14`, `139249d`)
- [x] Full Next.js Coach Desk + Expo/React Native Athlete App + `/phone` web preview
- [x] Auth (login, magic link, password reset), role-based access control, Supabase RLS schema
- [x] Mobile-first Coach Desk (`390×844` bottom thumb nav: Desk, Review, Chat, Athlete, More)
- [x] Single-screen Check-In Review with 2-column side-by-side physique photos + tap-to-zoom lightbox
- [x] Ghost pose overlay on camera capture + 1600px compression + 10-min signed media URLs + 50 MB video uploads
- [x] Athlete Home rings, Train logger (previous weights + 60/90/120/180s rest timer), Nutrition plan + calorie-matched swaps
- [x] 162 verified UK foods + 825 exercises seeded
- [x] Check-in feedback composer + automatic check-in chaser job
- [x] Hosted Stripe Web Checkout + Customer Portal + webhook handler
- [x] Resend/Postmark email adapter + Expo push adapter + Health sync baseline
- [x] 43 passing automated unit/store tests at that point

### B. Overnight Sprint — Phase 1 (`0ef2ca9`) — COMPLETE
- [x] **Menstrual Cycle Tracker:** 4 phases (Menstrual, Follicular, Ovulatory, Luteal) with phase expectations + automatic period lead-up water-retention reassurance and amber weight-chart bands on Client Home, Check-In, Weight Chart, and Coach Check-In Review.
- [x] **Smart Meal-Timing & Conditional 15-Min Post-Meal Logging Pushes:** Scheduled meal reminders + conditional push 15 minutes after each planned meal time that is **automatically suppressed** if the meal is already logged (`/api/jobs/meal-reminders`).
- [x] **UK Supplements Database: 53 supplements** across 6 categories + searchable coach stack builder.
- [x] **Coach-Only PED & Ancillary Compound Database: 38 compounds** (strictly isolated from clients, automated access tests, linked to exact bloodwork markers) feeding `/clients/[id]/protocol`.
- [x] **Editable Client FAQ** (12 UK bodybuilding defaults) + instant search on the phone app.
- [x] **First-Time Guided Setup & Navigation:** Interactive coach onboarding checklist + client walkthrough.
- **Result:** Phase 1 finished with 54 tests passing.

### C. Overnight Sprint — Phase 2 (`396b0ed`) — COMPLETE
- [x] **Oura Ring-Grade Luxury Visual Polish Pass:** Typography upgrade, generous margins, calmer screen density, ambient-glow layered cards, curved gradient area charts, glowing Oura-style rings, minimalist icons across both coach desk & athlete phone.
- [x] **Smart Daily Hydration & Caffeine Tracker:**
  - **One-tap presets:** `1 coffee`, `1 tea`, `1 sugar-free can of juice`, `250ml`, `500ml`, `750ml`, `1L`, `1.5L`, `2L` + custom ml.
  - Pinnable **"My bottle"** shortcut, **one-tap Undo**, optional **Electrolytes** tag, **automatic daily caffeine tally** with a sleep-friendly 7-hour pre-bed cut-off note, **per-client coach toggle** for whether coffee/tea/sugar-free juice count toward the daily water target (normal weeks vs peak week), and hydration summary on Coach Check-In Review.
  - **Unified single water total** across every screen.
- [x] **Oura Ring API v2 Integration (alongside Apple Health & Health Connect):** OAuth connect/callback flow (`/api/wearables/oura/start`, `/api/wearables/oura/callback`) + provider adapter syncing Readiness Score, Sleep Score & duration, HRV, Resting Heart Rate, Steps, and Temperature Deviation (sample/test-mode recovery card until the founder's Oura Developer client ID & secret are added), with smart deduplication alongside Apple Health — surfaced on Athlete Home and Coach Check-In Review.
- [x] **Knowledge Bank:** 3 structured, searchable guides (**Gut Health, Sleep & Biofeedback**, **What Foods Do**, **Approved Food Sources**) on coach desk (`/library/knowledge`) and phone.
- [x] **Default "Gut Health and Hydration Drink"** automatically pre-populated in every client's (and new signup's) Supplements section.
- [x] **Demo Physique Photos:** Demo athlete Alex Mercer's 4 founder-authorised demo physique photos (`public/demo-poses/`) wired into side-by-side check-in comparison and ghost pose overlay (zero real client photos).

### D. Overnight Sprint — Phase 3 (`db94549`) — COMPLETE
- [x] **Adaptive Gap-Based Notifications (5 pillars: check-ins, meals, water, training, supplements):** Clients who are consistent (80%+ over 7 days or already logged today) stay quiet on those habits; clients slipping get targeted nudges only for the specific habit they missed, capped at 2 per day and silent during sleep. Live overview + pause toggle on the coach Reminders screen (`/api/jobs/adaptive-nudges`).
- [x] **Full regression run:** 72/72 tests passing, desk + phone typechecks green, every screen verified at desktop (`1440×900`) and phone (`390×844`).

### E. Still Open
- [ ] Final brand name (still placeholder `Coach App`).
- [ ] Live Oura, Stripe, email and push keys when moving out of test mode.
- [ ] Public live web preview (app not yet published online).

---

## 7. Coaching Voice & Product Copy Standards

- **Check-in feedback format:** Always sandwich format (1. Praise/wins, 2. Clear numbered adjustments, 3. Encouraging close).
- **Mandatory written check-in closing line:** `"That's it from me… if you need me, give me a shout. There are no silly questions."` *(Never write just "No silly questions".)*
- **Weight progress format:** `"First weight: 12th October - 155.1kg"`, `"Latest weight: 9th December - 141.6kg"`, total lost + timeframe + stone equivalent.
- **Message formatting:** Generous spacing, short lines separated by returns, warm plain UK English.

---

## 8. Infrastructure & Estimated Running Costs

- **Lean launch (free tiers):** ~**£10/month** (Apple Developer Programme £79/year ≈ £6.60/mo is the only unavoidable recurring dev cost; Google Play £20 one-off; Supabase/Hosting/Expo/Resend free starter tiers).
- **Production paid tiers (scaling):** ~**£45–£60/month** (Supabase Pro ~£20, app hosting ~£16, Apple Dev ~£7/mo, Stripe standard fees ~1.5% + 20p + 0.7% Billing on web checkout — zero Apple 15–30% IAP cut).

---

## 9. Open Decisions & Launch Blockers

1. **Final Brand Name:** Pick from `NXG Coach`, `Lorvyn`, `Ulvio`, `Savro`, `Velvik`, `Talvik`, `Kovaro` (or another name) + register domain & trademark check.
2. **Production Accounts / API Keys (when moving from test-mode to live):**
   - Supabase production project (DB + Storage + Auth)
   - Stripe live account (Checkout + Customer Portal + Webhook secret)
   - Oura Developer App (`OURA_CLIENT_ID`, `OURA_CLIENT_SECRET`)
   - Resend or Postmark domain for transactional email
   - Apple Developer (£79/yr) & Google Play (£20 one-off) for native Expo EAS builds
3. **Git Push Token:** Refresh Cursor Origin / GitHub auth on the cloud dev environment so `139249d` and overnight commits push cleanly to remote.

---

## 10. How Another AI Model Can Collaborate Cleanly With Us

To avoid duplicating work or breaking architecture while both AIs work on this project:
- **Best high-value lanes for a second AI model right now:**
  1. **UI/UX Design Critique & Visual Systems:** Review screenshots against Oura Ring / Whoop standards; propose exact Tailwind/React Native design tokens, SVG ring/chart specs, typography scales, and micro-interaction specs.
  2. **Brand Identity & Go-To-Market:** Finalise brand name positioning, colour palette, app store copy, landing page copy, and onboarding flow scripts.
  3. **Product Architecture & Edge-Case Review:** Audit the data model, Oura Ring v2 + Apple Health reconciliation rules (e.g. deduplicating steps/sleep when a client wears both Apple Watch and Oura Ring), peak-week hydration/sodium/carb-load workflows, and female athlete cycle-tracking UX.
  4. **Self-Contained Feature Specs / PRDs / Copy:** Write polished Knowledge Bank articles, FAQ answers, push notification copy, or standalone React/TypeScript components that can be dropped straight into `apps/client` or `app/(desk)`.
- **Hard guardrails for any collaborator AI:**
  - Never put real client names, real client photos, or personal health data into code, prompts, or mock seeds.
  - Keep UK English (`programmes`, `fibre`, `litres`, `kg`).
  - Keep Coach-Only PED/protocol data strictly isolated from client views/APIs.
  - Maintain mobile-first (`390×844`) parity for every coach screen as well as every client screen.
