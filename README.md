# AetherOS: JWST

Research-grade NASA/ESA/CSA **James Webb Space Telescope (JWST)** telemetry platform, 3D orbital flight simulator, and interactive 4D optical astrophysics suite.

---

## Core Capabilities

### 1. 3D Cosmic Canvas & Real-Time Galactic Kinematics
- **Full-Scale 3D Universe (`src/components/CosmicCanvas.tsx`)**: Smooth WebGL navigation spanning Solar System planets, moons, asteroids, comets, Lagrange L2 probes (`JWST`), constellations (including Orion's Belt & Sword / M42), Milky Way spiral structure, Local Group galaxies, deep quasars, and volumetric Dark Matter halo filaments.
- **Real-Time Ephemeris**: Powered by `astronomy-engine` (`src/utils/orbitalMath.ts`) with variable time-warp controls (`1×` to `86,400×`), date scrubbing (`2026–2065`), and live galactic motion vector visualization.
- **3D Attitude Gimbal HUD (`src/components/GimbalHUD.tsx`)**: Corner 3D orientation indicator visualizing telescope pitch, yaw, roll, and boresight relative to the Ecliptic and Galactic North planes.

### 2. JWST 4D Optical Viewfinder & Live 4D Target Feed
- **4D WebGL & Custom GLSL Imagery (`src/components/JWST4DViewport.tsx`, `src/components/JWSTLiveViewfinder.tsx`)**:
  - **3D Spatial Orbit & Zoom**: Interactive `OrbitControls` around high-detail procedural models and GLSL shaders tailored to each JWST science target:
    - *Exoplanets*: **LHS 475 b** (tidally locked basaltic magma fissures), **K2-18 b** (Hycean global ocean + $\text{CH}_4/\text{CO}_2$ rim scattering), **TRAPPIST-1 e** (habitable-zone eyeball ocean belt), **Gliese 12 b** (temperate cloud shroud), **WASP-39 b & WASP-96 b** (bloated hot Saturns with escaping exospheres), and **Jupiter** (Great Red Spot, gossamer rings, and animated polar $\text{H}_3^+$ auroral curtains).
    - *Nebulae*: **Carina Nebula (Cosmic Cliffs)** and **Pillars of Creation (M16)** sculpted 3D dust columns with dust-penetrating infrared shaders and bipolar Herbig-Haro protostellar jets.
    - *Extragalactic & Relativistic*: **SMACS 0723 Deep Field** (central cD cluster galaxies with sheared gravitational-lensing Einstein arcs) and **M87\*** (supermassive black hole event horizon shadow, Doppler-beamed accretion disk, and 5,000 ly helical synchrotron jet).
  - **4th Dimension ($\Delta t$ & Spacetime Metric)**: Live temporal evolution playback/scrubbing and toggleable 4D gravitational potential curvature grid.
  - **Hyperspectral Wavelength Slicing ($\lambda = 0.6\text{–}28.0\,\mu\text{m}$)**: Filter-coupled infrared tuning from NIRCam/NIRSpec near-IR into dust-penetrating MIRI mid-IR, complete with 6-spike hexagonal PSF diffraction optics, FGS centroid reticle, and NIRSpec microshutter overlay.
- **Docked Live 4D Target Feed (`src/components/Live4DTargetFeed.tsx`)**: Triggered from the viewfinder or object inspector to simultaneously slew the main 3D universe camera to the target while streaming a persistent live 4D viewport HUD.

### 3. Astrophysics Lab & Mission Tools
- **JWST Mission Control (`src/components/JWSTMissionControl.tsx`)**: Science target slewing, 18-hexagonal beryllium mirror actuator phasing simulator, ISIM instrument telemetry, transmission spectra fitting, and 5-layer Kapton sunshield thermal profile.
- **Physics Sandbox (`src/components/PhysicsSandboxModal.tsx`)**: Real-time manipulation of gravitational constant $G$ and exoplanet transit photometric light-curve noise levels.
- **Interactive Science Modules (`src/components/tools/`)**:
  - Solar MHD Flare CME Engine (`FlareTool`)
  - Exoplanet Transit Light Curve Inversion (`TransitTool`)
  - Multi-band Spectroscopy (`SpectraTool`)
  - Gravitational Lens & Einstein Ring Analyzer (`LensTool`)
  - Synthetic FITS Data Exporter (`FITSTool`)
- **Deep Space Network (`DSNPanel`), Orbit Bench (`OrbitBenchPanel`), & Enterprise Kiosk / Academic Lab Modes (`CommercialSuiteModal`)**.

### 4. Persistence, Telemetry & Voice AI
- **Mission Logbook (`src/components/MissionLogbookModal.tsx`)**: Save and inspect timestamped telescope telemetry and simulation snapshots persisted via Firebase Firestore (`firestore.rules`, `firebase-blueprint.json`) and Cloud SQL PostgreSQL (`drizzle-orm`).
- **Authentication (`src/components/AuthContext.tsx`, `src/components/AuthBar.tsx`)**: Firebase Auth with server-side token verification (`src/middleware/auth.ts`) synced to PostgreSQL (`POST /api/auth/sync`, `GET/POST /api/observations`).
- **Voice AI Flight Assistant (`src/components/VoiceAssistantModal.tsx`)**: Server-proxied Gemini API integration (`POST /api/gemini/voice-assistant`).
- **WebSocket Connection Monitor (`src/components/WSStatusBadge.tsx`)**: Live top-header connection indicator backed by the `safeWebSocket` wrapper in `index.html`.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Three.js (`OrbitControls`, `RoomEnvironment`, `PMREMGenerator`, custom GLSL shaders), Lucide React, Recharts, `astronomy-engine`
- **Backend**: Node.js, Express (`server.ts`), `@google/genai`, `firebase-admin`
- **Persistence**: Firebase Firestore & Auth, Cloud SQL PostgreSQL with Drizzle ORM (`src/db/`)
- **PWA**: `vite-plugin-pwa`

---

## Project Structure

```text
├── index.html                  # App shell, metadata, and safeWebSocket shield
├── server.ts                   # Express full-stack server + Vite dev middleware (port 3000)
├── vite.config.ts              # Vite + Tailwind v4 + PWA configuration
├── drizzle.config.ts           # Drizzle Kit PostgreSQL configuration
├── firebase-blueprint.json     # Firestore data schema blueprint
├── firestore.rules             # Firestore security rules
└── src/
    ├── App.tsx                 # Main HUD orchestration & 3D/4D modal routing
    ├── db/                     # Drizzle schema, connection pool, and user/observation queries
    ├── middleware/             # Firebase ID token verification middleware
    ├── data/                   # Celestial catalog & physical ephemeris constants
    ├── utils/                  # Orbital kinematics, distance/travel metrics, audio synth
    └── components/
        ├── CosmicCanvas.tsx    # Primary 3D universe WebGL engine
        ├── JWST4DViewport.tsx  # 4D WebGL + GLSL astrophysics target renderer
        ├── JWSTLiveViewfinder.tsx # Interactive 4D Optical Viewfinder modal
        ├── Live4DTargetFeed.tsx   # Docked Live 4D Target Feed PiP HUD
        ├── JWSTMissionControl.tsx # 18-hex phasing, instruments & sunshield telemetry
        ├── MissionLogbookModal.tsx# Firestore telemetry snapshot logbook
        ├── PhysicsSandboxModal.tsx# Interactive gravity & transit noise sandbox
        ├── GimbalHUD.tsx       # 3D attitude & Ecliptic orientation indicator
        └── tools/              # Flare, Transit, Spectra, Lens & FITS exporters
```

---

## Getting Started

### Prerequisites
- Node.js 20+
- Environment variables configured in `.env` (see `.env.example`):
  - `GEMINI_API_KEY`: Server-side Gemini API key for the Voice AI endpoint.
  - `APP_URL`: Hosted application URL.
  - `DATABASE_URL` (optional for local DB features): Cloud SQL PostgreSQL connection string used by Drizzle ORM.

### Commands

```bash
# Install dependencies
npm install

# Run full-stack development server (Express + Vite on port 3000)
npm run dev

# Type-check TypeScript
npm run lint

# Build production bundle
npm run build

# Start production server
npm start
```
