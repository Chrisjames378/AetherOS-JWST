# AetherOS: JWST

An independent, browser-based **JWST-inspired observatory simulator and astrophysics visualisation toolkit** combining a 3D Solar System, orbital calculations, spectral demonstrations, data tools, and a Gemini-powered guide.

> **Scientific and affiliation notice:** AetherOS is an independent software project. It is not built, operated, approved, or endorsed by NASA, ESA, CSA, or the Space Telescope Science Institute (STScI). The app does not connect to or control the JWST spacecraft. Unless a panel explicitly identifies a public data source, instrument values, packet streams, collaboration users, and optical feeds are simulations or illustrative examples—not live spacecraft telemetry or verified scientific measurements.

---

## Public JWST Archive Search

The landing page can resolve an astronomical target name and search nearby JWST observation metadata through the official MAST API. Only records explicitly marked `PUBLIC` are shown. The result includes the canonical target name, coordinates, search radius, observation ID, instrument, filters, data-product type, proposal metadata, and calibration level. It does not yet download or display FITS products, and archive metadata should be checked in MAST before scientific use.

Source documentation: [MAST API](https://mast.stsci.edu/api/v0/) · [MAST API tutorial](https://mast.stsci.edu/api/v0/MastApiTutorial.html) · [JWST MAST access](https://jwst-docs.stsci.edu/accessing-jwst-data/mast-api-access).

## Professional Enquiries and Collaboration

The landing page includes a Work & Collaboration section for contract and project enquiries. Configure the public `VITE_PUBLIC_CONTACT_EMAIL` build variable only after a dedicated professional inbox has been created and verified. This is a public contact address, not an authentication email or secret. See [Work Enquiries and Notifications](docs/WORK_ENQUIRIES_AND_NOTIFICATIONS.md).

## Core Features

### 1. 3D Cosmic Canvas & Real-Time Galactic Kinematics
- **Full-Scale 3D Universe (`src/components/CosmicCanvas.tsx`, `src/components/SpacecraftAndComets.ts`)**: Smooth WebGL navigation across Solar System planets (Saturn Cassini rings, Uranus tilted rings, Neptune rings, Pluto & Charon, Eris), instanced Main Asteroid Belt & Kuiper Belt debris fields, dynamic anti-solar twin-tail comets (**1P/Halley**, **67P/Churyumov-Gerasimenko**, **NEOWISE**, **Hale-Bopp**), composite interstellar spacecraft (**Voyager 1 & 2** with Golden Record & 120 AU Heliopause shell, **Pioneer 10**, **New Horizons**, **Parker Solar Probe**, **Juno**, **JWST**, **Hubble**, **ISS**), constellations (Orion's Belt & M42), Local Group galaxies, deep quasars, and Dark Matter halo filaments.
- **Authentic SBbc Barred Spiral Milky Way**: Volumetric 27°-tilted galactic stellar bar, warm galactic bulge, 4 logarithmic spiral arms + Orion–Cygnus Spur ($R_0 = 26,670\text{ ly}$), dust extinction lanes, H-II emission nebulae, and halo star clusters.
- **Computed Ephemeris & Zen HUD**: Calculated locally with `astronomy-engine` (`src/utils/orbitalMath.ts`); these are ephemeris calculations, not live spacecraft telemetry. Supports variable time-warp (`1×` up to `1y/s`), date scrubbing (`1986–2065`, including quick jumps to **Halley 1986**, **Apophis 2029**, **Halley 2061**, and **Voyager 1**), Solar Apex galactic motion vectors, and Zen HUD toggle (`H`).
- **3D Attitude Gimbal HUD (`src/components/GimbalHUD.tsx`)**: Corner 3D orientation compass visualizing telescope pitch, yaw, roll, and boresight attitude relative to the Ecliptic and Galactic North planes for the active target.

### 2. JWST 4D Optical Viewfinder, Spectral Projection & 3D-to-Target Transitions
- **4D WebGL & Custom GLSL Imagery (`src/components/JWST4DViewport.tsx`, `src/components/JWSTLiveViewfinder.tsx`)**:
  - **Target-Accurate 3D Models & Shaders**:
    - *Solar System & Interstellar*: **1P/Halley** (outgassing nucleus with anti-solar ion & dust tails), **Voyager 1** (3.7m high-gain dish, 24k Golden Record, RTG & magnetometer booms), **Saturn** (Cassini rings & hexagonal polar vortex), and **Jupiter** (Great Red Spot, gossamer rings, and animated polar $\text{H}_3^+$ auroral curtains).
    - *Exoplanets*: **LHS 475 b** (tidally locked basaltic magma fissures), **K2-18 b** (Hycean ocean world with $\text{CH}_4/\text{CO}_2$ rim scattering), **TRAPPIST-1 e** (eyeball ocean habitable zone), **Gliese 12 b** (temperate cloud bands), and **WASP-39 b & WASP-96 b** (inflated hot Saturns with escaping exospheres).
    - *Nebulae & Deep Space*: **Orion Nebula (M42)** (Trapezium OB cluster & photoionization cavity), **Milky Way Core (Sgr A\*)** (nuclear bulge & relativistic accretion glow), **Carina Nebula (Cosmic Cliffs)**, **Pillars of Creation (M16)**, **SMACS 0723 Deep Field** (Einstein lensing arcs), and **M87\*** (SMBH shadow & helical synchrotron jet).
  - **Modelled 4D Celestial Spectral Projection Overlay**: Displays illustrative target-specific transmission and emission spectra ($\lambda = 0.6\text{–}28.0\,\mu\text{m}$) directly onto the optical feed—highlighting molecular bands ($\text{H}_2\text{O}$, $\text{CH}_4$, $\text{CO}_2$, $\text{SO}_2$, $\text{PAH}$, $\text{H}_3^+$, $\text{CO}$ coma lines, $z > 10$ Lyman breaks, synchrotron continua) with a live wavelength cursor and instantaneous flux readout.
  - **3D-to-Target Camera Transitions**: Smoothly damped transitions navigate between the wide **3D Orbital Perspective** (`CosmicCanvas` & wide orbital optical framing) and the **High-Magnification Optical View** (`JWSTLiveViewfinder`) with FOV and distance interpolation that yields cleanly to manual `OrbitControls` interaction.
  - **4D Spacetime & Hyperspectral Controls**: Interactive temporal phase playback/scrubbing ($\Delta t$), toggleable 4D gravitational potential metric grid, 6-spike hexagonal PSF diffraction optics, FGS centroid reticle, and NIRSpec microshutter overlay.

### 3. Docked Live 4D Target Feed & 60 FPS Auto-LOD Engine
- **4D Target Feed (`src/components/Live4DTargetFeed.tsx`)**: Docked Picture-in-Picture visualisation synced to the 3D orbital camera slew.
- **60 FPS Performance Monitoring & Automatic LOD Downsampling**: Continuously samples rolling frame times and displays live FPS, frame time (`ms`), and an FPS trend sparkline. When rendering load drops below the 60 FPS target budget, the viewport automatically steps down across `ULTRA`, `HIGH`, `BALANCED`, and `ECO` tiers—adjusting pixel ratio, swapping to lower-segment sphere/ring/grid geometries, and scaling particle `drawRange` without interrupting interaction.

### 4. Astrophysics Tools, Real-Time AI Navigator & Cross-Device Landing Portal
- **Cross-Device Landing Portal & Space Websites (`src/components/LandingPage.tsx`)**: Responsive entry portal built for phones, tablets, PCs, and Macs with direct mission presets and curated links to official NASA, ESA, JAXA, STScI, Deep Space Network Now, JPL Horizons, and Space Weather websites.
- **Real-Time AetherAI Space Navigator (`src/components/AetherAINavigator.tsx`, `POST /api/gemini/navigator`)**: Server-side `gemini-4-hydrogen` assistant with function calling (`fly_to_object`, `open_app_section`, `open_4d_viewfinder`, `set_simulation_time`, `toggle_category_layer`), simulation-context awareness, Web Speech voice input/output, and Google Search grounding for real-time space events.
- **JWST Mission Control Simulator (`src/components/JWSTMissionControl.tsx`)**: Simulated target slewing, 18-segment mirror phasing, illustrative instrument indicators, transmission-spectrum fitting, and a five-layer sunshield thermal visualisation.
- **Physics Sandbox (`src/components/PhysicsSandboxModal.tsx`)**: Real-time manipulation of gravitational constant $G$ and exoplanet transit photometric light-curve noise levels.
- **Astrophysics Demonstration Suite (`src/components/tools/`)**: Solar MHD flare/CME model (`FlareTool`), exoplanet transit inversion (`TransitTool`), multi-band spectroscopy visualisation (`SpectraTool`), gravitational lens and Einstein ring model (`LensTool`), and synthetic FITS exporter (`FITSTool`). These tools are educational/experimental and are not a substitute for calibrated science processing.
- **Mission Logbook, Collaboration Demo & Auth (`src/components/MissionLogbookModal.tsx`, `src/components/MultiplayerCollab.tsx`, `src/components/AuthContext.tsx`)**: User-owned simulation snapshots backed by **Firebase Firestore** and **Firebase Auth**. The collaboration room currently contains local sample users and notes only; it is not a remote multi-user service.
- **Connection Indicator & Voice AI (`src/components/WSStatusBadge.tsx`, `src/components/VoiceAssistantModal.tsx`)**: Header indicator for actual browser WebSocket state changes and a server-proxied Gemini assistant (`POST /api/gemini/voice-assistant`).

---

## Data provenance and what is actually live

AetherOS deliberately separates externally sourced data from local models:

| Feature | Source / status | Interpretation |
| --- | --- | --- |
| Solar System positions and event calculations | Local `astronomy-engine` calculations | Computed ephemerides; not spacecraft telemetry |
| Space-weather panel | NOAA Space Weather Prediction Center public JSON feeds | Live public space-weather observations when the feed responds; each value includes its source timestamp |
| Deep Space Network panel | NASA Eyes DSN XML feed when reachable | Live public DSN feed when parsed successfully; otherwise a clearly labelled simulated fallback |
| JWST optical view, instrument temperatures, link rates, packet counters | Local application simulation | Illustrative only; no JWST spacecraft connection |
| Collaboration room | Local sample content | No remote observers or verified peer collaboration |
| Spectra and FITS tools | Application models / synthetic exports | Not calibrated JWST observations or official pipeline products |

For real JWST observations, retrieve data from the [MAST archive](https://mast.stsci.edu/) and use the [STScI JWST Science Calibration Pipeline](https://jwst-docs.stsci.edu/jwst-science-calibration-pipeline) with the appropriate Calibration Reference Data System (CRDS) context. Record the observation ID, instrument/mode, pipeline version, CRDS context, processing settings, and source links alongside any imported product. Do not label synthetic FITS files or model spectra as calibrated observations.

## Production deployment

The production build is configured to write Vite output into `public/`, preserving the existing static icon. Vercel serves generated frontend assets from its public static directory while the side-effect-free root Express app handles API routes. The separate `dev-server.ts` launcher starts Vite and Express independently for local development, and serves the same static directory for standalone production.

1. Connect this GitHub repository to a **separate Vercel preview project** first.
2. Use Node.js 20 or newer and the repository's Bun lockfile.
3. Configure server-side environment variables: `GEMINI_API_KEY`, `APP_URL`, and (if persistence is enabled) `DATABASE_URL`.
4. Configure Firebase Authentication and Firestore for the same Firebase project; deploy the checked-in `firestore.rules`.
5. Run the GitHub Actions workflow. It checks TypeScript and builds the production assets.
6. Verify the preview homepage, static assets, sign-in, Firestore ownership isolation, AI request limits, and API health before considering production.

**Important deployment limits:** The in-memory AI rate limiter is best-effort per server instance, not a global quota. Add a shared rate-limit store or edge/WAF policy, enforce authenticated access where appropriate, and set provider spending limits before opening AI endpoints to unrestricted public traffic. The collaboration room remains demo-only. Do not put service-account credentials or Gemini keys in client-side code or commit them to Git.

## Industry outreach

A short capability statement and carefully qualified outreach templates are maintained in [`docs/OUTREACH_CAPABILITY_BRIEF.md`](docs/OUTREACH_CAPABILITY_BRIEF.md) and [`docs/OUTREACH_TARGETS_AND_DRAFTS.md`](docs/OUTREACH_TARGETS_AND_DRAFTS.md). These materials distinguish the independent simulation from real mission systems and explain the eligibility questions to resolve before pursuing NASA supplier pathways.

## Technologies Used

- **React 19 & TypeScript**: Modular functional UI components, React hooks, and `tsc --noEmit` type-checking.
- **Tailwind CSS v4**: Utility-first dark aerospace telemetry theme configured via `@tailwindcss/vite` and `src/index.css`.
- **Three.js**: WebGL rendering (`OrbitControls`, `RoomEnvironment`, `PMREMGenerator`, `ACESFilmicToneMapping`, custom GLSL `ShaderMaterial`s, procedural `CanvasTexture`s, and adaptive LOD geometries).
- **Firebase**: Firebase Authentication (Google Sign-In + server-side `firebase-admin` token verification) and Cloud Firestore real-time persistence (`firebase-applet-config.json`, `firestore.rules`).
- **Backend & Relational Persistence**: Node.js, Express (`server.ts`), Drizzle ORM + PostgreSQL (`pg`), `@google/genai`, `astronomy-engine`, `recharts`, `lucide-react`, and `vite-plugin-pwa`.

---

## Setup Instructions

### 1. Prerequisites
- **Node.js 20+** and **Bun** (recommended; the repository includes `bun.lock`) or npm
- Optional for full persistence & AI features: Firebase project configuration (`firebase-applet-config.json`), Cloud SQL / PostgreSQL `DATABASE_URL`, and a `GEMINI_API_KEY`.

### 2. Install & Configure Environment
```bash
# Install dependencies (recommended)
bun install
# Or use npm if preferred
npm install
```

Configure environment variables in `.env` based on `.env.example`:
```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
# Optional PostgreSQL connection string for Cloud SQL / Drizzle ORM
DATABASE_URL="postgresql://user:password@host:5432/dbname"
```

### 3. Run, Verify, and Build
```bash
# Start the Vite frontend on port 3000 and the Express API on port 3001
bun run dev

# Run TypeScript type verification
bun run lint

# Build production bundle
bun run build

# Start production server
bun run start
```

---

## Contributing to Simulation and Scientific Visualisation Modules

Simulation and visualisation components live primarily under `src/components/` and share unified coordinate, timestamp, and catalog contracts from `src/data/celestialCatalog.ts` and `src/utils/orbitalMath.ts`.

### Key Telemetry Modules
- `src/components/WSStatusBadge.tsx`: Subscribes to the global `safeWebSocket` proxy (`index.html`) to reflect live connection state (`OPEN` / `CONNECTING` / `CLOSED`).
- `src/components/GimbalHUD.tsx`: Renders a lightweight WebGL 3D attitude indicator synchronized to simulation time (`currentTimeMs`) and boresight orientation.
- `src/components/DSNPanel.tsx`: Deep Space Network station link status (`Goldstone`, `Madrid`, `Canberra`) and one-way light-time calculations.
- `src/components/JWSTMissionControl.tsx`: Live Ka-band telemetry strip, 18-segment wavefront error (WFE) mirror phasing state, and ISIM instrument diagnostics.
- `src/components/JWSTLiveViewfinder.tsx`, `src/components/JWST4DViewport.tsx`, & `src/components/Live4DTargetFeed.tsx`: 4D optical boresight viewport, real-time spectral projection overlay, and 60 FPS adaptive LOD performance telemetry.
- `src/components/MissionLogbookModal.tsx`: Captures and restores telemetry snapshots (`targetId`, `currentTimeMs`, metadata notes) in Firestore.

### Contribution Guidelines
1. **Keep 3D & HUD Layers Decoupled**: Never allocate Three.js `Vector3`, `Matrix4`, or geometries inside `requestAnimationFrame` loops; pre-allocate scratch objects at module scope and dispose all geometries, materials, textures, and render targets on unmount.
2. **Avoid Overlay Blur Over Active WebGL Canvases**: Use crisp opaque/translucent backgrounds (`bg-bg/92`, `bg-surface`) without `backdrop-blur-*` or infinite pulsing CSS dots on elements overlapping WebGL canvases.
3. **Preserve Spectral & Catalog Consistency**: When adding a new science target to `OBSERVATION_SCHEDULE` in `JWSTLiveViewfinder.tsx`, ensure its `catalogId` maps cleanly to `CELESTIAL_MAP` (`src/data/celestialCatalog.ts`) and include an entry in `TARGET_SPECTRAL_PROFILES` so the 4D Spectral Projection overlay displays accurate bands.
4. **Throttle High-Frequency Telemetry Callbacks**: Report FPS, frame time, or distance samples on bounded intervals (~500 ms) rather than calling React `setState` every animation frame.
5. **Validate Before Submitting**: Run both `npm run lint` (`tsc --noEmit`) and `npm run build` to verify zero TypeScript or bundler regressions.


## Engineering readiness and verification

The active engineering work is tracked separately from production readiness. See:

- [Seven-priority delivery tracker](docs/SEVEN_PRIORITY_DELIVERY_TRACKER.md)
- [Production readiness audit](AETHEROS_PRODUCTION_READINESS_AUDIT.md)
- [Firestore collaboration deployment and tests](docs/COLLABORATION_DEPLOYMENT_AND_TESTS.md)
- [Gemini usage budget setup](docs/GEMINI_BUDGET_SETUP.md)

A passing build does not mean that external Firebase rules, database migrations, NASA/STScI services, or Vercel deployments have been activated or live-verified. The working branch is intentionally kept separate from `main`.

