# AetherOS: JWST — Seven-priority delivery tracker

Working branch: `aetheros-jwst/production-readiness`  
Pull request: https://github.com/Chrisjames378/AetherOS-JWST/pull/2

This tracker separates code implementation from deployment and live acceptance. A feature is not considered production-complete merely because it compiles.

## 1. FITS preview and product access

**Implemented**
- MAST product listing filters to records explicitly marked `PUBLIC`.
- Direct downloads remain hosted by STScI.
- Uncompressed FITS files can request a maximum 64 KiB byte-range header preview.
- Added a real public FITS pixel-preview API for supported 2D primary/IMAGE HDUs, preferring SCI extensions. It uses HTTP Range only, caps pixel data at 32 MiB, downsamples to at most 512 × 512, applies BSCALE/BZERO, and retains available WCS fields.
- The landing page now renders the returned grayscale pixels on an accessible canvas and clearly labels the linear min/max preview as not calibrated scientific analysis.
- The endpoint refuses full-file responses, validates byte ranges, and never stores the FITS product.

**Still required**
- Live verification against representative public MAST products and STScI Range behaviour.
- FITS checksum verification, broader multi-HDU edge-case coverage, and full WCS validation.
- Calibrated scientific display stretches and spectral-product visualisation remain separate future work.

## 2. Genuine scientific visualization and provenance

**Implemented**
- Public MAST observation coordinates are retained and visualized in a tangent-plane sky-field plot.
- Real 2D FITS image pixels can now be previewed from public archive products using a bounded grayscale display path.
- Target centre, search radius, archive source, and limitations are labelled.
- Synthetic FITS exports and simulated telemetry are explicitly distinguished from observational data.

**Still required**
- Science-grade calibrated pixel and spectral visualizations from real public JWST products.
- Unit, uncertainty, coordinate-frame, time-standard, and calibration-version validation for each supported product type.
- Scientific review before claiming research-grade analysis.

## 3. Firebase authentication and user isolation

**Implemented**
- Firebase bearer-token middleware has dependency-injected tests for missing, invalid, and valid identities.
- PostgreSQL observation query tests assert per-user row scoping.
- Mission-log ownership rules prevent user ID reassignment.

**Still required**
- [x] Two-user Firebase Emulator tests for room creation/join, outsider denial, membership escalation, and mission-log ownership.
- Disposable PostgreSQL integration tests with separate user records.
- Negative tests for cross-user reads/writes across every user-owned collection.
- No production database or Firebase rules have been modified by this branch.

## 4. Gemini usage and spending controls

**Implemented**
- Per-IP minute rate limits and prompt/history size validation.
- Public MAST search, product, and FITS-header routes are limited to 30 requests per IP per minute (best-effort per instance).
- Navigator and voice output caps (768 and 256 tokens).
- Per-instance daily quotas (defaults 120 requests per endpoint).
- Optional PostgreSQL shared daily quota using an atomic upsert, with a migration and fail-closed behaviour.

**Still required**
- Apply migration to an approved disposable database and test concurrent requests across instances.
- Configure provider-side monetary budgets, alerts, and durable usage monitoring.
- Enable shared quota mode only after the migration is applied to the intended database.

## 5. Real collaboration

**Implemented**
- Firebase-authenticated room creation and invitation-code joining.
- Random 24-character invitation codes with seven-day expiry.
- Realtime Firestore room and research-note subscriptions.
- Member-scoped rules and author-owned append-only messages.

**Still required**
- Deploy reviewed Firestore rules to the confirmed Firebase project.
- [x] Firebase Emulator two-user/unauthorized-user tests.
- Presence, role management, invitation revocation, room cleanup, and file sharing.
- No external collaboration service is claimed live yet.

## 6. Mobile and rendering performance

**Implemented**
- Low-power device detection for the JWST 4D view.
- Balanced baseline LOD and 1.25 DPR cap for low-power devices.
- Lower antialiasing/DPR on the primary 3D observatory for low-power devices.
- Pause the main observatory render loop when the page is hidden, except during active WebXR presentation.

**Still required**
- Physical Android and iOS profiling, GPU-memory testing, thermal/battery checks, and regression testing across desktop GPUs.
- Review large bundle chunks and measure first-load performance on a constrained mobile network.

## 7. Preview deployment and live acceptance

**Implemented**
- Separate working branch and PR #2.
- GitHub Actions type-check, tests, and production asset build.
- API health endpoint and explicit readiness/provenance documentation.

**Blocked / still required**
- Current Vercel status reports the account build/deployment rate limit; no new preview deployment can be verified.
- After the limit clears, deploy Preview only and verify homepage response, `/api/health`, MAST search, public product listing, bounded FITS header request, authenticated data persistence, and collaboration rules.
- Production remains untouched. Do not merge or deploy Production without explicit approval.

## Safety boundary

No production database migration, Firebase rules deployment, PR merge, or production deployment is authorized by this tracker. Each requires a separate review and explicit approval.


## Additional hardening pass — 29 November 2026

### Implemented on the working branch
- Added a streaming response reader that enforces a hard byte ceiling while reading, cancels the upstream stream immediately when the limit is exceeded, and rejects oversized declared content lengths.
- FITS header preview now validates the upstream Content-Range end offset against the 64 KiB ceiling before reading the body. The preview endpoint no longer relies on buffering an arbitrary upstream arrayBuffer() and checking its size afterwards.
- Added regression tests for bounded reads, declared oversized bodies, streaming overflow/cancellation, and MAST byte ranges beyond the preview ceiling.
- Expanded GitHub Actions to run the production server after the build, verify /api/health and the homepage, and add dependency/configuration plus working-tree secret scanning.

### Verification status
- The existing application-code CI run passed before the CI workflow expansion.
- Latest complete GitHub Actions run [46179314516](https://github.com/Chrisjames378/AetherOS-JWST/actions/runs/46179314516) passed TypeScript, Astronomy Engine CommonJS loading, FITS preview tests, automated tests, Firestore Emulator rules tests, production build/startup smoke tests, Trivy, and Gitleaks.
- Trivy reported zero HIGH/CRITICAL dependency findings after the patched transitive dependencies were resolved.
- Gitleaks passed with a narrow exception for the single public Firebase Web API key line in `firebase-applet-config.json`; see `docs/SECURITY_CONFIGURATION.md`.
- No production deployment, database migration, Firebase rules deployment, or PR merge has been performed.

### Next engineering gates
1. Confirm the expanded CI workflow passes, including production startup and security scanning.
2. Review dependency findings and add an explicit lockfile-based dependency update policy.
3. Live-test the new bounded FITS pixel-preview endpoint against public MAST products, then complete checksum and full WCS validation.
4. Complete disposable PostgreSQL two-user integration tests; Firebase Emulator rules tests now pass in CI.
5. Create a fresh Preview after Vercel's daily deployment quota resets, then verify homepage, health, live MAST FITS pixels, and mobile behaviour.


### Dependency vulnerability remediation update

- The first Trivy scan identified three HIGH-severity transitive dependency findings: @grpc/grpc-js (CVE-2026-101916), body-parser (CVE-2026-111181), and source-map-js (CVE-2026-93749).
- Added package-manager overrides targeting patched releases and refreshed the Bun lockfile in CI. A subsequent Trivy scan reported zero vulnerabilities for the resolved lockfile.
- The initial secret scan identified the public Firebase Web API key in the browser configuration. It is documented as public client configuration and narrowly allowlisted by file and exact JSON line; server credentials remain unallowlisted.
- Production server startup, homepage response, /api/health, Firestore Emulator rules, dependency scan, and secret scan now pass together in the latest complete workflow.


## Authenticated observation API hardening — 29 November 2026

- Added a dedicated validation boundary for authenticated PostgreSQL observation writes.
- Required target names and notes are normalized with Unicode NFC, trimmed, type-checked, and length-limited (120 and 8,000 characters).
- Optional target ID, category, wavelength band, and SNR metadata have explicit type/length limits and safe defaults.
- Rejects unsupported fields (including attempts to supply ownership/user identifiers), control characters, arrays, and non-object payloads.
- The authenticated POST /api/observations route now validates the request before resolving the Firebase-linked user or writing to PostgreSQL.
- Added unit tests for valid/defaulted payloads, Unicode normalization, missing/oversized values, invalid types, control characters, and mass-assignment attempts.

**Verification:** GitHub Actions is running against the latest branch head. This is application-level validation coverage; a disposable PostgreSQL integration test and end-to-end authenticated two-user persistence test remain outstanding. No database migration or production data was touched.

## PostgreSQL migration readiness — 29 November 2026

- Added `migrations/0001_initial_schema.sql` for the users, observations, and custom_targets tables and per-user chronology indexes, matching the Drizzle schema.
- Added a rollback-only PostgreSQL integration verifier. It requires a dedicated `TEST_DATABASE_URL` and an explicit disposable-database confirmation, refuses a URL identical to `DATABASE_URL`, creates a random temporary schema, applies both migrations, verifies two-user observation scoping and atomic AI quota limits, then rolls everything back.
- Added `bun run test:postgres` and `docs/POSTGRES_DISPOSABLE_TESTING.md` with the safe execution procedure.

**Important:** The integration verifier has not yet been run because no disposable PostgreSQL connection string was supplied to this workflow. Adding migration files does not apply them anywhere. Production remains untouched.
## Spectroscopy explorer accuracy and provenance — 29 November 2026

- Replaced the previous animated, hard-coded spectrum display with a wavelength-calibrated teaching explorer spanning 0.6–20 µm.
- Selected filter channels now drive their own nominal centre wavelength and approximate envelope (F090W, F150W, F200W, F277W, F356W, F444W, F770W, F1130W, F1500W).
- Schematic absorption markers are placed at 1.4, 4.3, and 15.0 µm on the same linear wavelength axis; the selected contrast control changes the illustrative profile.
- Removed perpetual animation and redraw on resize/selection changes to reduce mobile CPU and battery use.
- Added a visible disclosure that continuum/absorption curves are teaching simulations, filter widths are approximate, and no measured MAST spectrum, calibrated throughput curve, or atmospheric inference is being shown.
- Added unit tests for wavelength mapping, filter metadata/envelopes, and bounded illustrative flux.

**Scientific limitation:** this is still a teaching simulation. The next spectroscopy milestone is ingestion of actual public MAST spectral products (including 1D extracted spectra) with unit, wavelength-grid, uncertainty, quality-flag, and provenance handling before displaying any measured flux.
## FITS WCS centre-coordinate support — 29 November 2026

- Added a conservative FITS WCS conversion utility for the common `RA---TAN` / `DEC--TAN` projection.
- Supports a complete CD matrix or CDELT with optional PC matrix, using FITS one-based reference pixels and gnomonic projection.
- Returns no coordinate when metadata is incomplete, singular, unsupported, or invalid; it does not guess or silently substitute observation target coordinates.
- FITS image preview responses now include an optional computed image-centre sky coordinate and the landing page displays it when available.
- Added tests for reference-pixel identity, RA wrap-around, PC/CDELT handling, and unsupported/singular metadata.

**Scope limitation:** this does not yet implement SIP distortion, alternate WCS versions, non-TAN projections, or full astrometric validation. Coordinates are only shown for the supported TAN form.

## Collaboration revocation and background-render efficiency — 29 November 2026

- Added an owner-only invitation revocation control to the collaboration room.
- Firestore rules now permit only the room owner to add a server-timestamped `revokedAt` field; invitation reads and membership joins are denied after revocation. Existing invitation fields remain immutable.
- Added Firebase Emulator coverage for owner revocation, non-owner denial, revoked invitation read denial, and rejected join attempts.
- The main simulation animation loop now stops while the document is hidden and resumes with a reset frame clock when visible, avoiding unnecessary background CPU work and large catch-up steps.

**Verification:** GitHub Actions is running for the updated branch. These changes are not deployed; Firestore rules remain source-only until separately reviewed and approved.

## Remaining six-workstream completion gates

The following workstreams are being advanced on this protected branch; none is declared production-complete until its tests and live acceptance evidence exist:

1. **Real MAST spectroscopy:** identify public X1D products; implement bounded FITS BINTABLE extraction for wavelength, flux, uncertainty, and data-quality columns; preserve units, calibration metadata, and archive provenance; test with representative fixtures and live public products.
2. **Image processing:** add checksum verification and broaden FITS HDU/WCS handling with strict byte, dimension, and CPU ceilings; validate against public reference files.
3. **Workspace isolation:** complete authenticated two-user persistence tests and enforce owner-scoped reads/writes for every workspace-owned resource; run only against a disposable database.
4. **Collaboration roles:** add explicit owner/editor/viewer capabilities, member removal, and audit-safe role transitions; prove each permission boundary in the Firebase Emulator.
5. **Mobile performance:** profile constrained-device render paths, lazy-load heavy science modules, and measure memory, frame time, and battery/thermal behaviour on physical Android/iOS devices.
6. **Release readiness:** close review findings, verify Preview deployment and live MAST/API/auth flows, and record acceptance evidence. Production release still requires separate explicit approval.


## Public JWST X1D spectrum ingestion — 29 November 2026

- Added a bounded FITS BINTABLE decoder for scalar numeric columns commonly used in 1D spectra. It preserves wavelength/flux units, uncertainty values, and integer DQ flags.
- Added a public-only MAST X1D extraction service and `/api/observations/:obsid/products/:productIndex/fits-spectrum-preview` endpoint. It requires an uncompressed `x1d` FITS product, scans a bounded number of HDUs, uses HTTP Range requests, and caps SCI table payloads at 8 MiB / 200,000 rows.
- Added parser fixtures and service-level tests for valid spectra, unsupported formats, bounds, and non-X1D rejection.
- Connected the spectroscopy explorer to the real-data endpoint. It can load a public spectrum by MAST observation ID and product index, display normalized observed flux, and retain the explicit teaching-simulation fallback. The displayed line is normalized for visualization; raw values and FITS units remain in the API payload.
- The current decoder intentionally rejects vector/complex/string table columns and does not yet merge multiple spectral orders or exposures. DQ flags are surfaced but not interpreted as a science-quality mask; users must review them before scientific conclusions.

**Verification:** CI is running for the updated branch. Live MAST acceptance with representative public X1D products remains required before calling this feature production-ready.


## X1D data-quality transparency — 29 November 2026

- The X1D BINTABLE decoder now computes bounded per-value DQ counts plus zero-flag, non-zero-flag, and missing-flag row totals while parsing.
- The API preserves raw per-sample DQ values and exposes the summary; the spectroscopy explorer displays the counts and explicitly states that flags are not interpreted or masked.
- Added tests for mixed flags, all-zero flags, and products without a DQ column.

**Scientific limitation:** JWST instrument-specific DQ bit definitions and recommended masks vary by product/instrument. Counts are descriptive only and must not be treated as a quality assessment or as a substitute for the relevant calibration reference documentation.


## Production packaging and MAST response clarity — 29 November 2026

- Moved `tsx` into runtime dependencies because the production start command executes it; production-only installs must retain the runtime entrypoint.
- Commented out the placeholder `DATABASE_URL` in `.env.example` so copying the example does not falsely enable PostgreSQL with a dummy host.
- MAST errors explicitly marked safe now retain their useful user-facing message and upstream 4xx/5xx status; arbitrary provider and database errors remain generic.
- Public MAST product responses now report `totalPublic` and `truncated` separately from the maximum 100 returned products, and the UI discloses when the list is capped.
