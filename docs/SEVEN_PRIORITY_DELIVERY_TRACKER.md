# AetherOS: JWST — Seven-priority delivery tracker

Working branch: `aetheros-jwst/production-readiness`  
Pull request: https://github.com/Chrisjames378/AetherOS-JWST/pull/2

This tracker separates code implementation from deployment and live acceptance. A feature is not considered production-complete merely because it compiles.

## 1. FITS preview and product access

**Implemented**
- MAST product listing filters to records explicitly marked `PUBLIC`.
- Direct downloads remain hosted by STScI.
- Uncompressed FITS files can request a maximum 64 KiB byte-range header preview.
- The endpoint refuses full-file responses, filters displayed metadata keys, and does not load image pixels.

**Still required**
- Actual image-pixel rendering from suitable JWST FITS image extensions.
- FITS checksum verification, robust multi-HDU handling, and full WCS validation.
- Live verification that STScI honours the requested byte range for representative public products.

## 2. Genuine scientific visualization and provenance

**Implemented**
- Public MAST observation coordinates are retained and visualized in a tangent-plane sky-field plot.
- Target centre, search radius, archive source, and limitations are labelled.
- Synthetic FITS exports and simulated telemetry are explicitly distinguished from observational data.

**Still required**
- Calibrated pixel and spectral visualizations from real public JWST products.
- Unit, uncertainty, coordinate-frame, time-standard, and calibration-version validation for each supported product type.
- Scientific review before claiming research-grade analysis.

## 3. Firebase authentication and user isolation

**Implemented**
- Firebase bearer-token middleware has dependency-injected tests for missing, invalid, and valid identities.
- PostgreSQL observation query tests assert per-user row scoping.
- Mission-log ownership rules prevent user ID reassignment.

**Still required**
- Two-user Firebase Emulator tests.
- Disposable PostgreSQL integration tests with separate user records.
- Negative tests for cross-user reads/writes across every user-owned collection.
- No production database or Firebase rules have been modified by this branch.

## 4. Gemini usage and spending controls

**Implemented**
- Per-IP minute rate limits and prompt/history size validation.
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
- Firebase Emulator two-user/unauthorized-user tests.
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
