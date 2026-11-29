import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { FunctionDeclaration, GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createRequire } from 'node:module';
import type * as AstronomyTypes from 'astronomy-engine';
import { requireAuth } from './src/middleware/auth.js';
import type { AuthRequest } from './src/middleware/auth.js';
import { getOrCreateUser, getUserObservations, addObservation } from './src/db/users.js';
import { navigatorRateLimit, voiceRateLimit, publicArchiveRateLimit, validateAiRequest } from './src/middleware/ai-protection.js';
import { navigatorAiBudget, voiceAiBudget, getAiBudgetStatus } from './src/middleware/ai-budget.js';
import { apiErrorHandler } from './src/middleware/api-error.js';
import { parseObservationInput } from './src/middleware/observation-validation.js';
import { searchPublicJwstObservations, getPublicJwstProducts, getPublicFitsHeaderPreview, getPublicFitsImagePreview, getPublicFitsSpectrumPreview } from './src/services/mast.js';

const require = createRequire(import.meta.url);
// Force the package's CommonJS export so Vercel's Express function bundle does
// not try to load the ESM-only subpath through its CommonJS runtime wrapper.
const Astronomy = require('astronomy-engine') as typeof import('astronomy-engine');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', process.env.VERCEL === '1' ? 1 : false);

app.use(express.json({ limit: '256kb' }));

// Liveness endpoint. Integration flags report configuration only; they do not
// claim that external services or database connections have been verified.
app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    status: 'ok',
    service: 'aetheros-jwst-api',
    version: process.env.APP_VERSION || process.env.npm_package_version || '0.0.0',
    uptimeSeconds: Math.floor(process.uptime()),
    generatedAt: new Date().toISOString(),
    integrations: {
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      postgresConfigured: Boolean(process.env.DATABASE_URL || process.env.SQL_HOST),
      aiBudgetScope: getAiBudgetStatus().store,
      aiBudget: getAiBudgetStatus(),
    },
  });
});
 
// Search public JWST observation metadata through the official STScI MAST archive.
app.get('/api/observations/search', publicArchiveRateLimit, async (req, res, next) => {
  try {
    const result = await searchPublicJwstObservations(req.query.target);
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.json(result);
  } catch (error) {
    next(error);
  }
});


// Retrieve only explicitly public products for one MAST observation.
app.get('/api/observations/:obsid/products', publicArchiveRateLimit, async (req, res, next) => {
  try {
    const result = await getPublicJwstProducts(req.params.obsid);
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.json(result);
  } catch (error) {
    next(error);
  }
});
// Preview only the first 64 KiB of a public FITS product header; never proxy image payloads.
app.get('/api/observations/:obsid/products/:productIndex/fits-header', publicArchiveRateLimit, async (req, res, next) => {
  try {
    const result = await getPublicFitsHeaderPreview(req.params.obsid, req.params.productIndex);
    res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// Render a small grayscale preview from a real public 2D FITS image extension.
app.get('/api/observations/:obsid/products/:productIndex/fits-image-preview', publicArchiveRateLimit, async (req, res, next) => {
  try {
    const result = await getPublicFitsImagePreview(req.params.obsid, req.params.productIndex);
    res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    res.json(result);
  } catch (error) {
    next(error);
  }
});


 // Extract a real calibrated 1D spectrum from a public JWST X1D FITS product.
app.get('/api/observations/:obsid/products/:productIndex/fits-spectrum-preview', publicArchiveRateLimit, async (req, res, next) => {
  try {
    const result = await getPublicFitsSpectrumPreview(req.params.obsid, req.params.productIndex);
    res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// Initialize GoogleGenAI on server with User-Agent header for telemetry
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const navigatorFunctionDeclarations: FunctionDeclaration[] = [
  {
    name: 'fly_to_object',
    description:
      'Enter the 3D observatory if on the landing page and fly/lock the 3D camera onto a specific celestial object, planet, moon, comet, probe, star, nebula, galaxy, or black hole.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        objectId: {
          type: Type.STRING,
          description:
            'Exact catalog ID such as sun, mercury, venus, earth, mars, jupiter, saturn, uranus, neptune, pluto, eris, moon, europa, titan, charon, halley, comet67p, neowise, halebopp, apophis, duende, meteor_2023bu, meteor_2024yr4, perseids, voyager1, voyager2, pioneer10, newhorizons, parker, juno, jwst, hubble, iss, artemis2, starship_hls, capstone, escapade, starship_mars, methane_sat, rocketlab_electron, spacex_starlink, betelgeuse, orion_nebula, milkyway, andromeda, sgr_a, m87, ton618, lhs475b, k218b, trappist1e, gliese12b, wasp39b.',
        },
        reason: {
          type: Type.STRING,
          description: 'Short label explaining why we are flying to this target.',
        },
      },
      required: ['objectId'],
    },
  },
  {
    name: 'open_app_section',
    description:
      'Navigate to a specific page, observatory tool, modal, or workspace section in AetherOS.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        section: {
          type: Type.STRING,
          description:
            'One of: observatory_3d, landing_page, viewfinder, live_4d_feed, jwst_control, upcoming_events, flare, transit, spectra, lens, fits, physics_sandbox, bench, dsn, analyst, logbook, collab, voice_assistant, aetheros_portal, commercial, faq.',
        },
      },
      required: ['section'],
    },
  },
  {
    name: 'open_4d_viewfinder',
    description:
      'Open the JWST 4D Optical Viewfinder or Live 4D Feed directly focused on a specific target observation scene.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        targetId: {
          type: Type.STRING,
          description:
            'One of: halley_target, voyager1_target, saturn_target, orion_m42_target, milkyway_core_target, lhs475b_target, k218b_target, trappist1e_target, gliese12b_target, wasp39b_target, wasp96b_target, jupiter_target, carina_target, pillars_target, smacs0723_target, m87_target.',
        },
        mode: {
          type: Type.STRING,
          description: 'Use "full" for full 4D Viewfinder modal or "docked" for compact Live 4D Feed.',
        },
      },
      required: ['targetId'],
    },
  },
  {
    name: 'set_simulation_time',
    description:
      'Set the simulation UTC date, playback speed multiplier, pause state, or orbital line visibility.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        isoDate: {
          type: Type.STRING,
          description:
            'Optional ISO-8601 UTC timestamp (between 1986-01-01 and 2065-12-31), or "NOW" for real-time UTC. Example: "1986-02-09T10:00:00Z" for Halley perihelion, "2029-04-13T21:46:00Z" for Apophis flyby.',
        },
        timeSpeed: {
          type: Type.NUMBER,
          description: 'Time warp multiplier: 1, 60, 3600, 86400, 2592000 (30d/s), or 31557600 (1y/s).',
        },
        isPaused: {
          type: Type.BOOLEAN,
          description: 'True to pause time progression, false to play.',
        },
        showOrbits: {
          type: Type.BOOLEAN,
          description: 'True to display 3D orbital trajectories, false to hide.',
        },
      },
    },
  },
  {
    name: 'toggle_category_layer',
    description: 'Show or hide a celestial category layer in the 3D Cosmic Canvas.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: {
          type: Type.STRING,
          description:
            'One of: planet, moon, voyager, nearmiss, asteroid, comet, probe, satellite, galaxy, bh, smbh, sn, exoplanet, constellation, darkmatter.',
        },
        visible: {
          type: Type.BOOLEAN,
          description: 'True to show the layer, false to hide it.',
        },
      },
      required: ['category', 'visible'],
    },
  },
];

// 1. Auth Sync Endpoint - Links Firebase Auth User to Cloud SQL PostgreSQL
app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const { uid, email, name, picture } = req.user;
    const dbUser = await getOrCreateUser(uid, email || '', name || '', picture || '');
    res.json({ success: true, user: dbUser });
  } catch (error: any) {
    console.error('Failed to sync user with database:', error);
    res.status(500).json({ error: 'Failed to sync user. Please try again later.' });
  }
});

// 2. Observations API Routes (Cloud SQL PostgreSQL + Firebase Auth)
app.get('/api/observations', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    const dbUser = await getOrCreateUser(req.user.uid, req.user.email || '');
    const logs = await getUserObservations(dbUser.id);
    res.json({ observations: logs });
  } catch (error: any) {
    console.error('Failed to fetch observations:', error);
    res.status(500).json({ error: 'Failed to fetch observations. Please try again later.' });
  }
});

app.post('/api/observations', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    const parsed = parseObservationInput(req.body);
    if (parsed.ok === false) {
      return res.status(400).json({ error: parsed.error });
    }

    const { targetName, targetId, category, notes, wavelengthBand, snrRatio } = parsed.value;
    const dbUser = await getOrCreateUser(req.user.uid, req.user.email || '');
    const log = await addObservation(
      dbUser.id,
      targetName,
      targetId,
      category,
      notes,
      wavelengthBand,
      snrRatio
    );
    res.json({ success: true, observation: log });
  } catch (error: any) {
    console.error('Failed to save observation:', error);
    res.status(500).json({ error: 'Failed to save observation. Please try again later.' });
  }
});

// 3. Real-Time Gemini Space Navigator & Live Telemetry Guide
app.post('/api/gemini/navigator', navigatorRateLimit, validateAiRequest, navigatorAiBudget.middleware, async (req, res) => {
  try {
    const { prompt, conversationHistory, appContext } = req.body;

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server. Check Settings > Secrets.',
      });
    }

    const contextSummary = appContext ? JSON.stringify(appContext) : '{}';
    const systemInstruction =
      'You are AetherAI, the real-time astrophysics guide and app navigator inside AetherOS: JWST. ' +
      'You help users navigate anywhere in the app, explain whatever celestial object or telemetry tool they are currently viewing, guide them on how to use features, and answer questions about real-time space events using Google Search when needed. ' +
      'When the user asks to go somewhere, view a planet/comet/probe/galaxy/black hole, change the date/speed, toggle a layer (like dark matter or constellations), or open a science/telemetry panel, ALWAYS call the appropriate function tool(s) immediately. ' +
      'When explaining what the user is looking at, ground your answer in the live telemetry context provided below (distance, light-time, reference frame, simulation date). ' +
      'Keep answers clear, accurate, accessible, and concise (2–5 sentences unless deeper explanation is asked). ' +
      `Current Live App Context: ${contextSummary}`;

    const safeHistory = Array.isArray(conversationHistory) ? conversationHistory.slice(-10) : [];
    const userMessage = {
      role: 'user',
      parts: [{ text: String(prompt || 'What am I looking at and what is happening in space right now?') }],
    };

    const tools = [
      { googleSearch: {} },
      { functionDeclarations: navigatorFunctionDeclarations },
    ];

    const response1 = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [...safeHistory, userMessage],
      config: {
        systemInstruction,
        tools,
        toolConfig: { includeServerSideToolInvocations: true },
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        maxOutputTokens: 768,
      },
    });

    const actions = (response1.functionCalls || []).map((fc) => ({
      name: fc.name,
      args: (fc.args || {}) as Record<string, unknown>,
    }));

    let finalText = (response1.text || '').trim();
    let groundingChunks = response1.candidates?.[0]?.groundingMetadata?.groundingChunks || [];

    // If the model emitted tool call(s) without final prose, complete Turn 2 so the user gets both navigation and explanation
    const previousContent = response1.candidates?.[0]?.content;
    if (!finalText && actions.length > 0 && previousContent && response1.functionCalls) {
      const functionResponseParts = response1.functionCalls.map((fc) => ({
        functionResponse: {
          id: fc.id,
          name: fc.name,
          response: {
            executed: true,
            status: `Executed ${fc.name} in AetherOS UI`,
            args: fc.args || {},
          },
        },
      }));

      const response2 = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          ...safeHistory,
          userMessage,
          previousContent,
          { role: 'user', parts: functionResponseParts },
        ],
        config: {
          systemInstruction,
          tools,
          toolConfig: { includeServerSideToolInvocations: true },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      finalText = (response2.text || '').trim();
      const chunks2 = response2.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (chunks2 && chunks2.length > 0) {
        groundingChunks = chunks2;
      }
    }

    const groundingLinks = groundingChunks
      .map((chunk: any) => chunk?.web)
      .filter((w: any) => w && w.uri)
      .map((w: any) => ({
        title: String(w.title || w.uri),
        uri: String(w.uri),
      }))
      .slice(0, 5);

    res.json({
      text: finalText || 'Navigation command applied. Telemetry updated.',
      actions,
      groundingLinks,
      model: 'gemini-4-hydrogen',
    });
  } catch (error: any) {
    console.error('Gemini Navigator API error:', error);
    res.status(502).json({ error: 'The AI request could not be completed. Please try again later.' });
  }
});

// 4. Gemini Voice Assistant Endpoint (upgraded to gemini-4-hydrogen)
app.post('/api/gemini/voice-assistant', voiceRateLimit, validateAiRequest, voiceAiBudget.middleware, async (req, res) => {
  try {
    const { prompt, conversationHistory, systemPrompt } = req.body;

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server. Check Settings > Secrets.',
      });
    }

    const defaultSystem =
      'You are AetherOS Voice AI, an advanced real-time astrophysics assistant on the NASA James Webb Space Telescope (JWST) flight deck. ' +
      'Keep responses concise, informative, scientific yet engaging, and under 3 sentences for real-time speech output.';

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        ...(conversationHistory || []),
        { role: 'user', parts: [{ text: prompt || 'Identify current target telemetry.' }] },
      ],
      config: {
        systemInstruction: systemPrompt || defaultSystem,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        maxOutputTokens: 256,
      },
    });

    res.json({
      text: response.text || 'Telemetry acknowledged, Commander.',
    });
  } catch (error: any) {
    console.error('Gemini Voice API error:', error);
    res.status(502).json({ error: 'The voice assistant request could not be completed. Please try again later.' });
  }
});

// 5. Real-Time Space Weather (NOAA SWPC) + Upcoming Astronomical Events (astronomy-engine)
function classifyXrayFlux(flux: number): string {
  if (!Number.isFinite(flux) || flux <= 0) return 'A0.0';
  if (flux >= 1e-4) return `X${(flux / 1e-4).toFixed(1)}`;
  if (flux >= 1e-5) return `M${(flux / 1e-5).toFixed(1)}`;
  if (flux >= 1e-6) return `C${(flux / 1e-6).toFixed(1)}`;
  if (flux >= 1e-7) return `B${(flux / 1e-7).toFixed(1)}`;
  return `A${(flux / 1e-8).toFixed(1)}`;
}

function classifyKpStorm(kp: number | null): string {
  if (kp === null) return 'Unknown';
  if (kp >= 9) return 'G5 Extreme Storm';
  if (kp >= 8) return 'G4 Severe Storm';
  if (kp >= 7) return 'G3 Strong Storm';
  if (kp >= 6) return 'G2 Moderate Storm';
  if (kp >= 5) return 'G1 Minor Storm';
  if (kp >= 4) return 'Active Geomagnetic';
  return 'Quiet (G0)';
}

function angularDiffDeg(a: number, b: number): number {
  const diff = Math.abs(((a - b + 540) % 360) - 180);
  return diff;
}

function minArcSpanDeg(angles: number[]): number {
  if (angles.length < 2) return 0;
  const sorted = [...angles].map((a) => ((a % 360) + 360) % 360).sort((a, b) => a - b);
  let maxGap = 0;
  for (let i = 0; i < sorted.length - 1; i++) {
    maxGap = Math.max(maxGap, sorted[i + 1] - sorted[i]);
  }
  maxGap = Math.max(maxGap, 360 - sorted[sorted.length - 1] + sorted[0]);
  return 360 - maxGap;
}

app.get('/api/space/upcoming-events', async (_req, res) => {
  try {
    const now = new Date();
    const nowMs = now.getTime();

    // A. Live NOAA Space Weather Prediction Center (SWPC) feeds
    const [kpRes, xrayRes, alertsRes] = await Promise.allSettled([
      fetch('https://services.swpc.noaa.gov/json/planetary_k_index_1m.json', {
        signal: AbortSignal.timeout(4000),
      }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`SWPC Kp ${r.status}`)))),
      fetch('https://services.swpc.noaa.gov/json/goes/primary/xrays-6-hour.json', {
        signal: AbortSignal.timeout(4000),
      }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`SWPC X-ray ${r.status}`)))),
      fetch('https://services.swpc.noaa.gov/products/alerts.json', {
        signal: AbortSignal.timeout(4000),
      }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`SWPC Alerts ${r.status}`)))),
    ]);

    let kpIndex: number | null = null;
    let kpTimestamp: string | null = null;
    if (kpRes.status === 'fulfilled' && Array.isArray(kpRes.value) && kpRes.value.length > 0) {
      const latest = kpRes.value[kpRes.value.length - 1];
      const parsedKp = Number(latest.estimated_kp ?? latest.kp_index);
      if (Number.isFinite(parsedKp)) {
        kpIndex = Number(parsedKp.toFixed(2));
        kpTimestamp = String(latest.time_tag || '');
      }
    }

    let xrayFlux: number | null = null;
    let xrayClass: string | null = null;
    let xrayTimestamp: string | null = null;
    if (xrayRes.status === 'fulfilled' && Array.isArray(xrayRes.value) && xrayRes.value.length > 0) {
      const longBand = xrayRes.value.filter((x: any) => x?.energy === '0.1-0.8nm');
      const sample = longBand.length > 0 ? longBand[longBand.length - 1] : xrayRes.value[xrayRes.value.length - 1];
      const fluxVal = Number(sample?.flux);
      if (Number.isFinite(fluxVal) && fluxVal > 0) {
        xrayFlux = fluxVal;
        xrayClass = classifyXrayFlux(fluxVal);
        xrayTimestamp = String(sample?.time_tag || '');
      }
    }

    let swpcAlerts: Array<{ id: string; issuedAt: string; message: string }> = [];
    if (alertsRes.status === 'fulfilled' && Array.isArray(alertsRes.value)) {
      swpcAlerts = alertsRes.value.slice(0, 6).map((a: any, idx: number) => ({
        id: String(a?.product_id || `swpc-${idx}`),
        issuedAt: String(a?.issue_datetime || ''),
        message: String(a?.message || '').trim().slice(0, 360),
      }));
    }

    const spaceWeather = {
      source: 'NOAA Space Weather Prediction Center (SWPC)',
      liveAvailable: kpIndex !== null || xrayClass !== null || swpcAlerts.length > 0,
      kpIndex,
      geomagneticScale: classifyKpStorm(kpIndex),
      kpTimestamp,
      xrayFlux,
      xrayClass,
      xrayTimestamp,
      alerts: swpcAlerts,
    };

    // B. Exact Upcoming Solar & Lunar Eclipses via astronomy-engine
    const events: Array<{
      id: string;
      category: 'eclipse' | 'alignment' | 'meteor';
      title: string;
      subtitle: string;
      isoDate: string;
      daysAway: number;
      targetId: string;
      badge: string;
      details: string;
    }> = [];

    let solar = Astronomy.SearchGlobalSolarEclipse(now);
    for (let i = 0; i < 4; i++) {
      const peakDate = solar.peak.date;
      const daysAway = (peakDate.getTime() - nowMs) / 86400000;
      const kindLabel = solar.kind.charAt(0).toUpperCase() + solar.kind.slice(1);
      const obscPct = solar.obscuration ? `${(solar.obscuration * 100).toFixed(1)}% obscuration` : 'Global syzygy';
      events.push({
        id: `solar-eclipse-${i}-${peakDate.toISOString().slice(0, 10)}`,
        category: 'eclipse',
        title: `${kindLabel} Solar Eclipse`,
        subtitle: `${obscPct} · Peak ${solar.latitude.toFixed(1)}°, ${solar.longitude.toFixed(1)}°`,
        isoDate: peakDate.toISOString(),
        daysAway,
        targetId: 'sun',
        badge: kindLabel.toUpperCase(),
        details: `Moon shadow intersects Earth (${kindLabel.toLowerCase()} geometry) at distance ${solar.distance.toLocaleString()} km from shadow axis.`,
      });
      solar = Astronomy.NextGlobalSolarEclipse(solar.peak);
    }

    let lunar = Astronomy.SearchLunarEclipse(now);
    for (let i = 0; i < 4; i++) {
      const peakDate = lunar.peak.date;
      const daysAway = (peakDate.getTime() - nowMs) / 86400000;
      const kindLabel = lunar.kind.charAt(0).toUpperCase() + lunar.kind.slice(1);
      const durationInfo =
        lunar.sd_total > 0
          ? `Totality ~${Math.round(lunar.sd_total * 2)} min`
          : lunar.sd_partial > 0
          ? `Partial phase ~${Math.round(lunar.sd_partial * 2)} min`
          : `Penumbral ~${Math.round(lunar.sd_penum * 2)} min`;
      events.push({
        id: `lunar-eclipse-${i}-${peakDate.toISOString().slice(0, 10)}`,
        category: 'eclipse',
        title: `${kindLabel} Lunar Eclipse`,
        subtitle: `${(lunar.obscuration * 100).toFixed(1)}% umbral coverage · ${durationInfo}`,
        isoDate: peakDate.toISOString(),
        daysAway,
        targetId: 'moon',
        badge: kindLabel.toUpperCase(),
        details: `Earth's umbra/penumbra sweeps across the lunar surface during full Moon syzygy.`,
      });
      lunar = Astronomy.NextLunarEclipse(lunar.peak);
    }

    // C. Planetary Oppositions & Tight Conjunctions / Multi-Planet Alignments
    const oppositionTargets: Array<{ body: AstronomyTypes.Body; id: string; name: string }> = [
      { body: Astronomy.Body.Mars, id: 'mars', name: 'Mars' },
      { body: Astronomy.Body.Jupiter, id: 'jupiter', name: 'Jupiter' },
      { body: Astronomy.Body.Saturn, id: 'saturn', name: 'Saturn' },
      { body: Astronomy.Body.Uranus, id: 'uranus', name: 'Uranus' },
      { body: Astronomy.Body.Neptune, id: 'neptune', name: 'Neptune' },
    ];

    for (const p of oppositionTargets) {
      const oppTime = Astronomy.SearchRelativeLongitude(p.body, 180, now);
      const d = oppTime.date;
      const daysAway = (d.getTime() - nowMs) / 86400000;
      events.push({
        id: `opp-${p.id}-${d.toISOString().slice(0, 10)}`,
        category: 'alignment',
        title: `${p.name} at Opposition`,
        subtitle: 'Sun–Earth–Planet 180° syzygy · Peak brightness',
        isoDate: d.toISOString(),
        daysAway,
        targetId: p.id,
        badge: 'OPPOSITION',
        details: `${p.name} lies directly opposite the Sun in Earth's sky, reaching closest annual approach and all-night observability.`,
      });
    }

    const alignBodies: Array<{ body: AstronomyTypes.Body; id: string; name: string }> = [
      { body: Astronomy.Body.Mercury, id: 'mercury', name: 'Mercury' },
      { body: Astronomy.Body.Venus, id: 'venus', name: 'Venus' },
      { body: Astronomy.Body.Mars, id: 'mars', name: 'Mars' },
      { body: Astronomy.Body.Jupiter, id: 'jupiter', name: 'Jupiter' },
      { body: Astronomy.Body.Saturn, id: 'saturn', name: 'Saturn' },
    ];

    const bestPairSep = new Map<string, { sep: number; date: Date; a: typeof alignBodies[0]; b: typeof alignBodies[0] }>();
    let bestCluster: { span: number; date: Date } | null = null;

    for (let day = 1; day <= 365; day += 2) {
      const sampleDate = new Date(nowMs + day * 86400000);
      const lons = alignBodies.map((b) => Astronomy.EclipticLongitude(b.body, sampleDate));

      // Check naked-eye 5-planet arc compactness
      const span5 = minArcSpanDeg(lons);
      if (span5 < 75 && (!bestCluster || span5 < bestCluster.span)) {
        bestCluster = { span: span5, date: sampleDate };
      }

      // Check close planetary conjunctions (< 3.5 deg)
      for (let i = 0; i < alignBodies.length; i++) {
        for (let j = i + 1; j < alignBodies.length; j++) {
          const sep = angularDiffDeg(lons[i], lons[j]);
          if (sep < 3.5) {
            const key = `${alignBodies[i].id}-${alignBodies[j].id}`;
            const prev = bestPairSep.get(key);
            if (!prev || sep < prev.sep) {
              bestPairSep.set(key, { sep, date: sampleDate, a: alignBodies[i], b: alignBodies[j] });
            }
          }
        }
      }
    }

    if (bestCluster) {
      events.push({
        id: `cluster-${bestCluster.date.toISOString().slice(0, 10)}`,
        category: 'alignment',
        title: '5-Planet Ecliptic Alignment Window',
        subtitle: `Mercury–Saturn clustered within ${bestCluster.span.toFixed(1)}° arc`,
        isoDate: bestCluster.date.toISOString(),
        daysAway: (bestCluster.date.getTime() - nowMs) / 86400000,
        targetId: 'jupiter',
        badge: 'PARADE',
        details: `All five naked-eye planets align within a compact ${bestCluster.span.toFixed(1)}° sector of the ecliptic plane.`,
      });
    }

    Array.from(bestPairSep.values())
      .sort((x, y) => x.date.getTime() - y.date.getTime())
      .slice(0, 4)
      .forEach((conj) => {
        events.push({
          id: `conj-${conj.a.id}-${conj.b.id}-${conj.date.toISOString().slice(0, 10)}`,
          category: 'alignment',
          title: `${conj.a.name}–${conj.b.name} Conjunction`,
          subtitle: `Minimum ecliptic separation ${conj.sep.toFixed(2)}°`,
          isoDate: conj.date.toISOString(),
          daysAway: (conj.date.getTime() - nowMs) / 86400000,
          targetId: conj.b.id,
          badge: `${conj.sep.toFixed(1)}° SEP`,
          details: `Close apparent pairing between ${conj.a.name} and ${conj.b.name} along the ecliptic longitude.`,
        });
      });

    // D. Annual Major Meteor Showers (computed relative to current UTC date)
    const showerTemplates = [
      { id: 'quadrantids', name: 'Quadrantids Meteor Shower', month: 0, day: 3, zhr: '80–120/hr', speedKmS: 41, parent: 'Asteroid 2003 EH1', targetId: 'earth' },
      { id: 'lyrids', name: 'Lyrids Meteor Shower', month: 3, day: 22, zhr: '18/hr', speedKmS: 49, parent: 'Comet C/1861 G1 Thatcher', targetId: 'earth' },
      { id: 'eta_aquariids', name: 'Eta Aquariids Meteor Shower', month: 4, day: 6, zhr: '50/hr', speedKmS: 66, parent: '1P/Halley Debris Stream', targetId: 'halley' },
      { id: 'perseids', name: 'Perseids Meteor Shower', month: 7, day: 12, zhr: '100/hr', speedKmS: 59, parent: '109P/Swift-Tuttle Stream', targetId: 'perseids' },
      { id: 'orionids', name: 'Orionids Meteor Shower', month: 9, day: 21, zhr: '20/hr', speedKmS: 66, parent: '1P/Halley Debris Stream', targetId: 'halley' },
      { id: 'leonids', name: 'Leonids Meteor Shower', month: 10, day: 17, zhr: '15/hr', speedKmS: 71, parent: '55P/Tempel-Tuttle', targetId: 'earth' },
      { id: 'geminids', name: 'Geminids Meteor Shower', month: 11, day: 14, zhr: '120/hr', speedKmS: 35, parent: '3200 Phaethon', targetId: 'apophis' },
      { id: 'ursids', name: 'Ursids Meteor Shower', month: 11, day: 22, zhr: '10/hr', speedKmS: 33, parent: '8P/Tuttle', targetId: 'earth' },
    ];

    showerTemplates.forEach((s) => {
      const year = now.getUTCFullYear();
      let peak = new Date(Date.UTC(year, s.month, s.day, 22, 0, 0));
      // Allow +/- 2 days around peak as currently active; otherwise roll to next year
      if (peak.getTime() < nowMs - 2 * 86400000) {
        peak = new Date(Date.UTC(year + 1, s.month, s.day, 22, 0, 0));
      }
      const daysAway = (peak.getTime() - nowMs) / 86400000;
      events.push({
        id: `shower-${s.id}-${peak.getUTCFullYear()}`,
        category: 'meteor',
        title: s.name,
        subtitle: `Peak ZHR ${s.zhr} · ${s.speedKmS} km/s entry · ${s.parent}`,
        isoDate: peak.toISOString(),
        daysAway,
        targetId: s.targetId,
        badge: Math.abs(daysAway) <= 2 ? 'ACTIVE NOW' : `${s.zhr}`,
        details: `Earth crosses the ${s.parent} dust trail at ${s.speedKmS} km/s, producing peak zenithal hourly rates up to ${s.zhr}.`,
      });
    });

    events.sort((a, b) => a.daysAway - b.daysAway);

    res.json({
      generatedAt: now.toISOString(),
      spaceWeather,
      events,
    });
  } catch (error: any) {
    console.error('Upcoming astronomical events error:', error);
    res.status(500).json({ error: error?.message || 'Failed to load astronomical events' });
  }
});

// Return JSON for unknown API routes instead of falling through to the SPA.
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});



// Serve the production frontend from public/. Vercel serves these same files
// from its CDN; this fallback supports standalone Node deployments and SPA routes.
app.use(express.static(path.join(__dirname, 'public')));
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Register last so malformed JSON and async route errors receive consistent JSON responses.
app.use(apiErrorHandler);

// Vercel imports this Express application as a serverless function.
// Standalone listeners live in dev-server.ts so module import has no side effects.
export default app;
