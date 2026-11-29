# AetherOS: JWST — Capability Brief

**Project:** AetherOS: JWST  
**Repository:** https://github.com/Chrisjames378/AetherOS-JWST  
**Live site (current main deployment):** https://aetheros-jwst.vercel.app/  
**Status:** Independent software prototype; a separate production-readiness branch and preview deployment are in progress.  
**Location:** New Zealand

## Overview

AetherOS is an independent browser-based observatory simulator and astrophysics visualisation toolkit. It combines a 3D celestial scene, locally computed orbital visualisations, data-feed integration, interactive science demonstrations, and a Gemini-powered in-app guide.

It is a software engineering and visualisation prototype—not a NASA system, not a JWST control console, and not a source of calibrated JWST science products.

## Current technical capabilities

- **Interactive visualisation:** React, TypeScript, Three.js, and Vite-based 3D/browser interfaces.
- **Orbital modelling:** Local ephemeris calculations using `astronomy-engine`.
- **Public data integration:** NOAA Space Weather Prediction Center feeds and the NASA Eyes DSN XML feed when reachable.
- **AI interface prototype:** Server-side Gemini API integration for natural-language navigation and tool-style actions.
- **Application backend:** Express API, Firebase Authentication/Firestore integration, and optional PostgreSQL persistence.
- **Science-tool demonstrations:** Transit curves, spectroscopy visualisations, solar-flare modelling, gravitational-lens demonstrations, and synthetic FITS export.
- **Deployment engineering:** GitHub Actions type-check/build workflow and a Vercel Express preview path.

## Data integrity and limitations

AetherOS labels its sources and modes explicitly:

| Area | Current status |
| --- | --- |
| Solar System positions | Computed locally; not spacecraft telemetry |
| NOAA space-weather panel | Public feed when available |
| NASA Eyes DSN panel | Public feed when available; simulated fallback is labelled |
| JWST optical/link/packet panels | Local simulation only |
| Collaboration room | Local demo data only; no remote peers or verification service |
| Spectra/FITS tools | Educational models and synthetic exports; not calibrated observations |

For genuine JWST observations, the intended route is to retrieve public products from the [MAST archive](https://mast.stsci.edu/) and use the [STScI JWST Science Calibration Pipeline](https://jwst-docs.stsci.edu/jwst-science-calibration-pipeline), recording observation identifiers, pipeline version, CRDS context, processing settings, and provenance. That integration is a future development item, not a capability being claimed as complete.

## Potential contract or collaboration work

The project is a portfolio demonstration of capabilities that could be applied to scoped paid work such as:

1. Scientific and engineering data dashboards.
2. Browser-based 3D/interactive data visualisation.
3. Public-data ingestion, transformation, and provenance tooling.
4. API integration and application backend development.
5. AI-assisted navigation and data-exploration prototypes.
6. Mobile-responsive interfaces and performance improvements.
7. Prototype development, technical documentation, and test automation.

I am interested in feedback, a small paid proof-of-concept, contract software development, or a suitable subcontracting opportunity. Any engagement would be scoped against the organisation's technical, security, quality, export-control, and supplier requirements.

## Important independence statement

AetherOS is independently developed and is not affiliated with, endorsed by, or operated by NASA, ESA, CSA, or STScI. No access to, control of, or privileged connection with the JWST spacecraft is claimed.
