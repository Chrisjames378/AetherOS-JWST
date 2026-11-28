# AetherOS: JWST — Production Readiness Audit

**Audit date:** 29 November 2026  
**Repository:** https://github.com/Chrisjames378/AetherOS-JWST  
**Working branch:** `aetheros-jwst/production-readiness`  
**Scope:** Initial source-level review of the repository README, package manifest, Vite configuration, Express server entry point, and application entry point. This is not yet a full dependency, runtime, security, or scientific validation audit.

## Executive assessment

AetherOS: JWST is an ambitious React/TypeScript + Three.js astronomy and observatory application. The repository describes a broad interactive 3D solar-system/galactic scene, JWST-themed viewfinder and mission-control interfaces, science-tool demonstrations, a Gemini-powered navigator, authentication, and observation persistence.

The existing work is a strong demonstration foundation. It must not, however, be presented as an operational NASA/JWST telemetry console or as producing validated scientific discoveries unless the relevant data feeds, instrument interfaces, calibration, and analysis have been independently verified. The interface should clearly label each value and visualisation as **live public data**, **computed ephemeris**, **modelled/simulated**, or **illustrative**.

## Confirmed initial findings

1. **Deployment architecture is partially prepared, but preview verification remains open.** Vercel now supports Express/Node server deployments and static assets from `public/`; its Express integration does not serve files through `express.static()`. The branch now builds Vite output into `public/` and keeps the Express server as the API entry point. Vercel announced WebSocket support in public beta in June 2026, but this repository does not yet implement a verified WebSocket collaboration server. References: https://vercel.com/docs/frameworks/backend/express and https://vercel.com/changelog/websocket-support-is-now-in-public-beta.
2. **Production startup has been corrected, but not yet smoke-tested.** The start script now uses `tsx server.ts` and the package declares Node.js 20+. A GitHub Actions workflow has been added to type-check and build the app. A clean install, production startup, and deployment smoke test are still pending.
3. **AI endpoint controls are improved but not production-complete.** Both Gemini endpoints now have bounded prompt/history validation, a 256 KB JSON body limit, per-instance best-effort rate limits, and generic provider error responses. They remain unauthenticated, and in-memory limits do not provide reliable global quotas across serverless instances. Add authenticated usage policy, shared/edge rate limiting, provider budgets, and monitoring before public launch. API keys remain server-side.
4. **Identity and persistence need a single documented trust model.** The README references Firebase Authentication/Firestore and PostgreSQL/Drizzle. Review user ownership, token verification, row-level isolation, retention, backup, and failure behaviour. Do not assume Firestore and PostgreSQL are interchangeable sources of truth.
5. **Scientific provenance must be explicit.** Distinguish genuine public archive data and validated ephemerides from procedural graphics, synthetic FITS output, modelled spectra, and simulated instrument telemetry. Every scientific dataset should carry source, observation/program identifiers where available, units, coordinate/time standard, processing version, and limitations.
6. **Performance and accessibility need device-based testing.** Three.js rendering, adaptive LOD, mobile GPU memory, reduced-motion behaviour, keyboard navigation, screen-reader labels, and graceful WebGL failure need automated and manual checks.
7. **PWA asset references have been corrected; installability still needs testing.** The manifest now points to the repository's existing SVG icon rather than missing PNG files, and the build output is configured under `public/`. Validate installability and confirm the service worker does not cache authenticated or sensitive API responses.

## Proposed delivery sequence

### Phase 1 — Baseline and safety
- [x] Initial source-level inventory of key routes, environment settings, Firebase rules, database schema, and major services.
- [x] Add bounded AI request validation and best-effort per-instance rate limits.
- [x] Add `/api/health` liveness/configuration endpoint without exposing secrets.
- [x] Add data-provenance disclosures and distinguish simulated DSN/JWST/collaboration content from public feeds.
- [x] Correct PWA icon references and production asset output path.
- [x] Add GitHub Actions checks for TypeScript, middleware tests, and Vite production build.
- [x] Lazy-load the 3D scene and on-demand research tools to reduce first-render work.
- [x] Separate the side-effect-free Vercel Express entry point from the local/standalone server launcher.
- [x] Add tests for AI prompt/history/context limits and per-IP rate limiting.
- [x] Add a public capability brief and outreach drafts for NASA supplier-development, KBR, STScI, and New Zealand Space Agency pathways.
- [x] Add a tested JSON API error boundary that preserves safe 4xx status codes.
- [x] Add public MAST JWST target/observation search and tests.
- [ ] Run dependency audit, full secret scan, production startup smoke test, and preview deployment.

### Phase 2 — Scientific integrity
- [x] Add a server-side MAST target resolver and public JWST observation metadata search with explicit public-data filtering and source/coordinate provenance.
- [x] Add public-only MAST product retrieval and direct STScI download links, with rights filtering and tests.
- [x] Add bounded public FITS header metadata preview (64 KiB range, public-rights recheck, no pixel download).
- [ ] Add calibrated image-pixel rendering, checksum verification, and full WCS validation; header preview alone is not an image preview.
- Use the official STScI `jwst` calibration pipeline for supported processing workflows rather than recreating calibration claims in frontend code.
- Validate coordinate frames, units, timestamps, spectral wavelength/flux conventions, uncertainty handling, and FITS metadata.
- Label synthetic FITS exports as synthetic and prevent them from being mistaken for observational products.

### Phase 3 — Security and backend
- [x] Add basic AI request validation, payload limits, and best-effort per-instance rate limits.
- [x] Prevent Firestore mission-log updates from changing the owning user ID.
- [x] Support `DATABASE_URL` for managed PostgreSQL deployments.
- [x] Add process-local UTC-day request allowances for anonymous Gemini navigator/voice calls and per-response output-token caps; expose non-secret budget status through `/api/health`.
- [ ] Add authenticated usage policy or a shared quota store, provider-side spending caps, and durable monitoring before multi-instance public launch.
- [x] Replace local collaboration mock with Firebase-authenticated Firestore rooms, expiring invitation codes, member-scoped messages, and restrictive rules in the repository.
- [ ] Deploy Firestore rules and run Firebase Emulator/two-user isolation tests before enabling collaboration for external users.
- [ ] Complete secret scanning and production logging review.

### Phase 4 — Production delivery
- [x] Add production start script, Vite output to Vercel's `public/` directory, API liveness endpoint, and CI workflow.
- [x] Configure the existing `aetheros-jwst` Vercel project for Express and a separate branch preview; keep the existing production deployment untouched.
- [ ] After the Vercel deployment limit resets, redeploy the latest branch and verify homepage, static assets, and `/api/health`.
- [ ] Configure Firebase, Gemini, and PostgreSQL environment variables without exposing secrets.
- [ ] Verify homepage, assets, API health, authentication, observation persistence, and mobile usability.
- [ ] Implement and test a real collaboration transport before describing the collaboration room as multi-user.

### Phase 5 — Research and industry presentation
- Publish an accurate capability statement, architecture overview, data provenance policy, demo walkthrough, test evidence, and limitations.
- Clearly state that AetherOS: JWST is an independent project and is not affiliated with, endorsed by, or an official NASA/ESA/CSA/STScI system.
- Prepare tailored outreach for STScI/JWST science software communities, NASA small-business/partnership channels, and relevant aerospace/engineering contractors. Seek feedback and collaboration first; pursue procurement routes only where eligibility and requirements are met.

## Initial source references reviewed

- `README.md`
- `package.json`
- `vite.config.ts`
- `server.ts`
- `src/App.tsx`
- `.env.example`


## Implementation updates committed to the working branch

The following changes are present on `aetheros-jwst/production-readiness`. The latest CI run passed; the Vercel runtime fix and MAST product retrieval are not yet deployed:

- Added `src/middleware/ai-protection.ts` with prompt/history size validation and best-effort per-instance rate limits for the Gemini endpoints.
- Reduced the Express JSON request limit to 256 KB and made AI/database error responses less revealing.
- Changed the production start command to `tsx server.ts` and declared Node.js `>=20`.
- Added `/api/health` with service/version/uptime and non-secret integration-configuration flags. It is a liveness endpoint, not a database connectivity check.
- Configured Vite to build to `public/` without deleting existing public assets; changed the production static fallback to the same directory.
- Added `DATABASE_URL` support to the PostgreSQL pool.
- Added GitHub Actions checks for dependency install, TypeScript, and production asset build.
- Corrected missing PWA icon references and updated the project metadata.
- Added clear disclosures to JWST link simulation, DSN simulated fallback, and local collaboration demo panels. The collaboration sample users/logs are not real remote participants.
- Tightened Firestore mission-log update ownership so a user cannot change the document's `userId` to another account.
- Rewrote the README around data provenance, limitations, and deployment setup.

## Remaining deployment and verification blockers

1. **CI passes on the current working branch.** The latest GitHub Actions run completed successfully: TypeScript check, middleware/service tests, and production asset build all passed. Preview runtime and deployment smoke tests remain open.
2. The Gemini endpoints are still callable without Firebase authentication. In-memory rate limits are not a substitute for shared quotas or provider-side spend controls.
3. No real remote collaboration/WebSocket server is implemented or verified.
4. Firebase/Firestore, PostgreSQL schema readiness, sign-in, and per-user persistence have not yet been exercised against a disposable test environment.
5. MAST observation import and official STScI pipeline integration are not yet implemented. Use the [MAST archive](https://mast.stsci.edu/) and [STScI JWST pipeline documentation](https://jwst-docs.stsci.edu/jwst-science-calibration-pipeline) as the authoritative path for real observation products and calibration.
6. Vercel preview build reached READY, but runtime smoke testing exposed a Node 24 JSON import-attribute error. The fix is committed in `207cf42` and passes CI, but a redeployment is blocked by Vercel's daily deployment API limit (HTTP 402; retry after 24 hours). The main deployment remains live and untouched. See `DEPLOYMENT_STATUS.md`.

## Acceptance gates

No production launch or external technical claim should be marked complete until:
- clean install and reproducible build pass;
- TypeScript and automated tests pass;
- server starts using the documented production command;
- secrets scan is clean;
- auth and cross-user isolation tests pass;
- API health/readiness and rate-limit tests pass;
- data provenance and simulated/live labels are verified;
- preview deployment passes desktop and mobile smoke tests.

---
This document records initial findings only. Items not inspected or tested must remain marked **not yet verified**, not assumed secure or complete.


### Public product retrieval update

The working branch now exposes `GET /api/observations/:obsid/products`, backed by `Mast.Caom.Products`. The service validates numeric observation IDs, returns only product rows explicitly marked `dataRights: PUBLIC`, and requires a product `dataURI`. The landing page lists those public products and links to the official STScI MAST download endpoint; AetherOS does not proxy or retain downloaded files. Automated tests cover public-only filtering, missing rights/URI metadata, and malformed observation IDs. Browser-side FITS preview and checksum verification remain unimplemented and must not be claimed as complete.


**Latest verification:** GitHub Actions run [46172266113](https://github.com/Chrisjames378/AetherOS-JWST/actions/runs/46172266113) completed successfully on the working branch. TypeScript, automated tests, and Vite production asset build passed. The Vercel deployment status check remains blocked by the account's build/deployment rate limit; this is not a failed application build. The `main` branch remains unchanged, and the working branch is seven commits ahead of `main` with no commits behind it.


### Gemini usage guardrails update

The working branch now enforces configurable per-instance UTC-day request allowances for the navigator and voice endpoints (defaults: 120 requests each), retains the per-IP minute rate limits, and caps generated output at 768 tokens for navigator responses and 256 tokens for voice responses. `/api/health` exposes only process-local counts/limits. These are protective guardrails, not a provider billing cap: serverless instances can reset or multiply the counters. A shared quota store and provider-side budget/alerts are still required for enforceable global spend control.


### Current development continuation

- **FITS metadata:** A public-only product can request a bounded byte-range preview of its uncompressed FITS header. The endpoint refuses an upstream full-file response, limits the range to 64 KiB, parses a safe allowlist of scientific metadata keys, and never downloads image pixels. Actual image rendering, checksums, and complete WCS validation remain open.
- **Collaboration:** The previous local-only mock has been replaced with authenticated Firestore room creation/join, 96-bit random invitation codes expiring after seven days, realtime room/member/message subscriptions, and member-scoped write rules. The Firestore rules are committed but have not been deployed to Firebase; collaboration must be tested in the Firebase Emulator with two users before external use.
- **Gemini guardrails:** Navigator/voice endpoints now use configurable per-instance daily request allowances (defaults 120 each), per-IP minute limits, and output caps (768/256 tokens). This is not a global billing limit.
- **Mobile rendering:** WebGL now detects low-power/mobile devices and starts at BALANCED LOD with a 1.25 DPR ceiling; recovery is constrained to the device's baseline tier. Hardware/device validation remains open.


### Authentication and database test progress

The Firebase token middleware now accepts an injected verifier for deterministic tests and has coverage for missing tokens, invalid tokens without verifier-detail leakage, and verified UID propagation. The PostgreSQL observation query is exposed as a query builder and has tests asserting that each request binds its own user-row ID. These tests improve regression coverage but do not replace two-user end-to-end integration against a disposable Firebase Emulator/PostgreSQL database.

### Scientific field visualization

The MAST search response now retains observation sky coordinates (`s_ra`, `s_dec`) and the landing page plots returned public observation positions around the resolved target centre using an approximate tangent-plane projection. The plot is based on archive coordinates, not detector pixels or spacecraft pointing telemetry. FITS header metadata preview remains distinct from calibrated image rendering.


### Mobile performance continuation

The JWST 4D renderer now detects low-power devices using coarse-pointer capability, hardware concurrency, and available device-memory hints. Those devices start at BALANCED LOD, use a 1.25 device-pixel-ratio ceiling, and cannot auto-recover above their baseline LOD. The main observatory renderer disables antialiasing and caps DPR at 1.0 on low-power devices, and pauses its animation loop while the document is hidden unless WebXR is presenting. These are code-level optimizations; real-device profiling on Android/iOS and desktop GPUs remains required.


### Shared Gemini quota option

The branch now includes `migrations/0002_ai_usage_daily.sql` and an atomic PostgreSQL upsert that reserves a request against a shared UTC-day counter for the navigator and voice scopes. Set `AI_BUDGET_STORE=postgres` only after applying the migration to the intended database. When enabled, the API fails closed with HTTP 503 if the quota store is unavailable and returns HTTP 429 when the shared limit is exhausted. Until enabled, the service retains process-local counters. This is still a request-count budget, not a guaranteed monetary cap; configure provider billing budgets and alerts separately. No migration has been applied to production.


### Latest verification snapshot

GitHub Actions run [46176230963](https://github.com/Chrisjames378/AetherOS-JWST/actions/runs/46176230963) completed successfully for the application code: TypeScript check, middleware/service/database tests, and production asset build all passed. Subsequent changes were limited to Firestore rules and documentation; those rules still require Firebase Emulator validation. The Vercel status check continues to report the account build/deployment rate limit, so no fresh Preview URL or live `/api/health`/MAST smoke test is available. The working branch remains separate from `main`; no production migration, rules deployment, merge, or production deployment has been performed.


## Latest hardening and verification — 29 November 2026

- Repaired the collaboration Firestore rules. Room and invitation creation must be atomic and mutually bound with `getAfter`/`existsAfter`; invitation IDs are validated; only an invited non-member may add their own UID; existing members cannot add other identities or transfer room ownership; message writes are member-only and append-only.
- Added Firebase Emulator tests covering owner room/invite creation, invited joins, outsider reads/writes, membership escalation, ownership transfer, mission-log cross-user isolation, invitation listing, and malformed codes.
- Added a 30-per-minute per-IP best-effort rate limit to public MAST search, product listing, and FITS header preview endpoints.
- Added hard streaming byte ceilings for FITS header reads and regression tests for upstream overflow/cancellation.
- Added dependency overrides and refreshed the Bun lockfile for three previously detected HIGH-severity transitive dependency issues. Trivy now reports zero HIGH/CRITICAL findings in the resolved dependency graph.
- Added Gitleaks scanning. The only finding was the public Firebase Web API key in the browser configuration; the exception is restricted to that key line in that file. Google Cloud API restrictions and Firebase App Check still require console-side verification.
- Latest full CI run [46178405283](https://github.com/Chrisjames378/AetherOS-JWST/actions/runs/46178405283) passed TypeScript, unit tests, Firebase Emulator rules tests, Vite production build, production server startup, homepage/API health smoke tests, Trivy, and Gitleaks.

**Still not verified:** real public JWST image-pixel rendering, calibrated spectra, disposable PostgreSQL two-user integration, physical mobile profiling, Vercel Preview/live MAST acceptance, and Google Cloud Firebase key restrictions/App Check. No production database migration, Firestore rules deployment, PR merge, or production deployment has been performed.


## Real FITS pixel preview implementation — 29 November 2026

- Added a bounded 2D FITS image-HDU parser and pixel decoder for BITPIX 8, 16, 32, -32, and -64. It reads primary/IMAGE HDUs, prefers SCI extensions, applies BSCALE/BZERO, and preserves available WCS cards.
- Added a server endpoint that fetches only explicit MAST byte ranges, refuses non-206/full-file responses, caps image data at 32 MiB, and produces a grayscale preview no larger than 512 × 512 pixels.
- Integrated the preview into the MAST public-product viewer using an accessible canvas. The UI explicitly states that its linear min/max stretch is a visual preview, not calibrated scientific analysis.
- Added synthetic FITS fixture tests for multi-HDU SCI selection, big-endian decoding, scaling, WCS metadata, and bounded MAST range access.
- Latest complete CI run [46178797127](https://github.com/Chrisjames378/AetherOS-JWST/actions/runs/46178797127) passed all checks, including TypeScript, 40 automated tests, Firebase Emulator rules tests, production build/server smoke tests, Trivy, and Gitleaks.

**Still required:** test this endpoint against real live public MAST FITS products; add FITS checksum and comprehensive WCS validation; build spectral visualisation; complete disposable PostgreSQL integration, device profiling, Vercel Preview acceptance, and Firebase key restrictions/App Check verification. This preview is not research-grade analysis.


## Vercel runtime diagnosis and fix — 29 November 2026

- Inspected the correct linked Vercel project, `aetheros-jwst` (Express), rather than the separate `aether-os-jwst` Vite project.
- The latest known READY preview deployment (`dpl_3ff1ojRvG7LwedKhurNdgLz3wHBY`, commit `c3674c2`) returned HTTP 500 for both `/` and `/api/health`. Vercel runtime logs identified `SyntaxError: Unexpected token 'export'` while the CommonJS function wrapper loaded `astronomy-engine/esm/astronomy.js`.
- Changed the server to use Node's `createRequire()` for the package's explicit CommonJS export while retaining its TypeScript type declarations. Added a CI assertion that loads `SearchGlobalSolarEclipse` and `NextLunarEclipse` from that exact runtime entry.
- Latest complete CI run [46179314516](https://github.com/Chrisjames378/AetherOS-JWST/actions/runs/46179314516) passed TypeScript, CommonJS entry verification, tests, Firestore Emulator rules, build, server startup/health smoke tests, Trivy, and Gitleaks.
- Separated FAQ content into a lightweight data module so LandingPage no longer statically imports the lazily loaded FAQ modal.

**Deployment blocker:** Vercel rejected a fresh Preview deployment with HTTP 402 `api-deployments-free-per-day` (more than 100 deployments in the current 24-hour period; retry after 86,400 seconds). No CLI fallback could be used because no local checkout/CLI credentials were available. No new deployment was created, and no production deployment or setting change was attempted. The existing preview remains broken until the corrected commit can be deployed and live-tested.
