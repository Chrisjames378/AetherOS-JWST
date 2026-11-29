import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { FunctionDeclaration, GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import * as Astronomy from 'astronomy-engine';
import { requireAuth, AuthRequest } from './src/middleware/auth.ts';
import { getOrCreateUser, getUserObservations, addObservation } from './src/db/users.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '10mb' }));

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
            'One of: observatory_3d, landing_page, viewfinder, live_4d_feed, live_imagery, jwst_control, upcoming_events, flare, transit, spectra, lens, fits, physics_sandbox, bench, dsn, analyst, logbook, research_log, collab, voice_assistant, aetheros_portal, commercial, faq.',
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
  {
    name: 'set_constellation_overlays',
    description:
      'Toggle the 4D Constellation Overlays mode showing historical star chart lines, celestial RA/Dec graticule, and mythological engraved atlas artwork on the sky sphere.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        visible: {
          type: Type.BOOLEAN,
          description: 'True to project constellation overlays and mythological art onto the 4D sky sphere; false to hide.',
        },
      },
      required: ['visible'],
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
    res.status(500).json({ error: error.message || 'Failed to sync user' });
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
    res.status(500).json({ error: error.message || 'Failed to fetch observations' });
  }
});

app.post('/api/observations', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    const { targetName, targetId, category, notes, wavelengthBand, snrRatio } = req.body;

    if (!targetName || !notes) {
      return res.status(400).json({ error: 'Target name and notes are required' });
    }

    const dbUser = await getOrCreateUser(req.user.uid, req.user.email || '');
    const log = await addObservation(
      dbUser.id,
      targetName,
      targetId || 'jwst_target',
      category || 'astronomy',
      notes,
      wavelengthBand,
      snrRatio
    );
    res.json({ success: true, observation: log });
  } catch (error: any) {
    console.error('Failed to save observation:', error);
    res.status(500).json({ error: error.message || 'Failed to save observation' });
  }
});

// 3. Real-Time Gemini Space Navigator & Live Telemetry Guide
app.post('/api/gemini/navigator', async (req, res) => {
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
    res.status(error?.status || 500).json({
      error: error?.message || 'Failed to process real-time AI request',
    });
  }
});

// 4. Gemini Voice Assistant Endpoint (upgraded to gemini-4-hydrogen)
app.post('/api/gemini/voice-assistant', async (req, res) => {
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
      },
    });

    res.json({
      text: response.text || 'Telemetry acknowledged, Commander.',
    });
  } catch (error: any) {
    console.error('Gemini Voice API error:', error);
    res.status(500).json({ error: error.message || 'Failed to process voice request' });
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
    const oppositionTargets: Array<{ body: Astronomy.Body; id: string; name: string }> = [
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

    const alignBodies: Array<{ body: Astronomy.Body; id: string; name: string }> = [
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

// =========================================================================
// 6. REAL-TIME TELEMETRY & LIVE IMAGERY INGESTION ENGINE
// =========================================================================

// SSRF-strict hostname allowlist for /api/space/image-proxy
const ALLOWED_IMAGERY_HOSTS = new Set([
  'sdo.gsfc.nasa.gov',
  'epic.gsfc.nasa.gov',
  'images-assets.nasa.gov',
  'services.swpc.noaa.gov',
  'apod.nasa.gov',
  'stsci-opo.org',
  'cdn.esawebb.org',
]);

function isAllowedImageryUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_IMAGERY_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed;
  } catch {
    return null;
  }
}

function toProxiedImageUrl(remoteUrl: string): string {
  return `/api/space/image-proxy?url=${encodeURIComponent(remoteUrl)}`;
}

// 6a. Live NASA JPL Deep Space Network XML Proxy (12s TTL Cache)
let dsnCache: { xml: string; fetchedAtMs: number } | null = null;

async function fetchLiveDsnXml(): Promise<{ xml: string; isLive: boolean; fetchedAtMs: number }> {
  const now = Date.now();
  if (dsnCache && now - dsnCache.fetchedAtMs < 12_000) {
    return { xml: dsnCache.xml, isLive: true, fetchedAtMs: dsnCache.fetchedAtMs };
  }

  const res = await fetch('https://eyes.nasa.gov/dsn/data/dsn.xml', {
    signal: AbortSignal.timeout(5000),
    headers: { 'User-Agent': 'AetherOS-Observatory/1.0' },
  });
  if (!res.ok) {
    throw new Error(`DSN upstream returned ${res.status}`);
  }
  const xml = await res.text();
  if (!xml.includes('<dsn>')) {
    throw new Error('Malformed DSN XML payload');
  }
  dsnCache = { xml, fetchedAtMs: now };
  return { xml, isLive: true, fetchedAtMs: now };
}

function summarizeDsnXml(xml: string): {
  activeCarriers: number;
  jwstStation: string | null;
  activeCraft: string[];
} {
  let activeCarriers = 0;
  let jwstStation: string | null = null;
  const craftSet = new Set<string>();

  const signalMatches = xml.match(/<(?:upSignal|downSignal)\b[^>]*>/g) || [];
  for (const tag of signalMatches) {
    if (/active="true"/.test(tag)) {
      activeCarriers++;
      const craftMatch = tag.match(/spacecraft="([^"]+)"/);
      if (craftMatch?.[1]) {
        craftSet.add(craftMatch[1]);
      }
    }
  }

  if (craftSet.has('JWST') || craftSet.has('-98')) {
    const jwstDishMatch = xml.match(/<dish\b[^>]*name="([^"]+)"[\s\S]{0,600}?(?:JWST|-98)/);
    jwstStation = jwstDishMatch?.[1] || 'DSN Active Carrier';
  }

  return {
    activeCarriers,
    jwstStation,
    activeCraft: Array.from(craftSet).slice(0, 10),
  };
}

app.get('/api/dsn', async (_req, res) => {
  try {
    const { xml, fetchedAtMs } = await fetchLiveDsnXml();
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=10');
    res.setHeader('X-DSN-Source', 'live-nasa-eyes');
    res.setHeader('X-DSN-Fetched-At', String(fetchedAtMs));
    res.send(xml);
  } catch (error: any) {
    res.status(502).json({
      error: error?.message || 'Unable to reach live NASA DSN XML upstream',
    });
  }
});

// 6b. SSRF-Safe Allowlisted Space Image Proxy (adds clean same-origin CORS for Three.js WebGL textures)
const imageBytesCache = new Map<string, { buf: Buffer; contentType: string; fetchedAtMs: number }>();

app.get('/api/space/image-proxy', async (req, res) => {
  const rawUrl = String(req.query.url || '').trim();
  const parsed = isAllowedImageryUrl(rawUrl);
  if (!parsed) {
    return res.status(400).json({ error: 'Invalid or non-allowlisted space imagery URL' });
  }

  const key = parsed.toString();
  const now = Date.now();
  const cached = imageBytesCache.get(key);
  if (cached && now - cached.fetchedAtMs < 180_000) {
    res.setHeader('Content-Type', cached.contentType);
    res.setHeader('Cache-Control', 'public, max-age=180');
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.send(cached.buf);
  }

  try {
    const upstream = await fetch(key, {
      signal: AbortSignal.timeout(7000),
      headers: { 'User-Agent': 'AetherOS-Observatory/1.0' },
    });
    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: `Upstream image error ${upstream.status}` });
    }
    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      return res.status(415).json({ error: 'Upstream resource is not an image' });
    }
    const arrayBuf = await upstream.arrayBuffer();
    if (arrayBuf.byteLength > 8 * 1024 * 1024) {
      return res.status(413).json({ error: 'Upstream image exceeds 8 MB safety ceiling' });
    }
    const buf = Buffer.from(arrayBuf);
    if (imageBytesCache.size > 48) {
      const oldestKey = imageBytesCache.keys().next().value;
      if (oldestKey) imageBytesCache.delete(oldestKey);
    }
    imageBytesCache.set(key, { buf, contentType, fetchedAtMs: now });

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=180');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.send(buf);
  } catch (error: any) {
    res.status(502).json({ error: error?.message || 'Failed to fetch upstream space image' });
  }
});

// 6c. Live Telemetry Snapshot + SSE Stream (SWPC + ISS + DSN)
export interface LiveSpaceTelemetryPayload {
  serverTimeMs: number;
  serverTimeIso: string;
  sourceHealth: {
    swpc: boolean;
    iss: boolean;
    dsn: boolean;
  };
  spaceWeather: {
    kpIndex: number | null;
    geomagneticScale: string;
    xrayClass: string | null;
    xrayFlux: number | null;
    solarWindSpeedKmS: number | null;
    solarWindDensityPcm3: number | null;
    solarWindTempK: number | null;
    imfBtNt: number | null;
    imfBzNt: number | null;
    updatedAt: string | null;
  };
  iss: {
    latitude: number | null;
    longitude: number | null;
    altitudeKm: number | null;
    velocityKmH: number | null;
    visibility: string | null;
    timestampMs: number | null;
  };
  dsn: {
    activeCarriers: number | null;
    jwstStation: string | null;
    activeCraft: string[];
  };
}

let telemetryCache: { data: LiveSpaceTelemetryPayload; fetchedAtMs: number } | null = null;

async function collectLiveSpaceTelemetry(): Promise<LiveSpaceTelemetryPayload> {
  const nowMs = Date.now();
  if (telemetryCache && nowMs - telemetryCache.fetchedAtMs < 10_000) {
    return {
      ...telemetryCache.data,
      serverTimeMs: nowMs,
      serverTimeIso: new Date(nowMs).toISOString(),
    };
  }

  const [kpRes, xrayRes, windPlasmaRes, windMagRes, issRes, dsnRes] = await Promise.allSettled([
    fetch('https://services.swpc.noaa.gov/json/planetary_k_index_1m.json', {
      signal: AbortSignal.timeout(4500),
    }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Kp ${r.status}`)))),
    fetch('https://services.swpc.noaa.gov/json/goes/primary/xrays-6-hour.json', {
      signal: AbortSignal.timeout(4500),
    }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Xray ${r.status}`)))),
    fetch('https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json', {
      signal: AbortSignal.timeout(4500),
    }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Plasma ${r.status}`)))),
    fetch('https://services.swpc.noaa.gov/json/rtsw/rtsw_mag_1m.json', {
      signal: AbortSignal.timeout(4500),
    }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Mag ${r.status}`)))),
    fetch('https://api.wheretheiss.at/v1/satellites/25544', {
      signal: AbortSignal.timeout(4500),
    }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`ISS ${r.status}`)))),
    fetchLiveDsnXml(),
  ]);

  let kpIndex: number | null = null;
  let updatedAt: string | null = null;
  if (kpRes.status === 'fulfilled' && Array.isArray(kpRes.value) && kpRes.value.length > 0) {
    const latest = kpRes.value[kpRes.value.length - 1];
    const parsedKp = Number(latest?.estimated_kp ?? latest?.kp_index);
    if (Number.isFinite(parsedKp)) {
      kpIndex = Number(parsedKp.toFixed(2));
      updatedAt = String(latest?.time_tag || '');
    }
  }

  let xrayFlux: number | null = null;
  let xrayClass: string | null = null;
  if (xrayRes.status === 'fulfilled' && Array.isArray(xrayRes.value) && xrayRes.value.length > 0) {
    const longBand = xrayRes.value.filter((x: any) => x?.energy === '0.1-0.8nm');
    const sample = longBand.length > 0 ? longBand[longBand.length - 1] : xrayRes.value[xrayRes.value.length - 1];
    const fluxVal = Number(sample?.flux);
    if (Number.isFinite(fluxVal) && fluxVal > 0) {
      xrayFlux = fluxVal;
      xrayClass = classifyXrayFlux(fluxVal);
      if (!updatedAt && sample?.time_tag) updatedAt = String(sample.time_tag);
    }
  }

  let solarWindSpeedKmS: number | null = null;
  let solarWindDensityPcm3: number | null = null;
  let solarWindTempK: number | null = null;
  if (windPlasmaRes.status === 'fulfilled' && Array.isArray(windPlasmaRes.value) && windPlasmaRes.value.length > 0) {
    const preferred =
      windPlasmaRes.value.find((row: any) => row?.active && Number(row?.proton_speed) > 0) ||
      windPlasmaRes.value.find((row: any) => Number(row?.proton_speed) > 0);
    if (preferred) {
      const speed = Number(preferred.proton_speed);
      const density = Number(preferred.proton_density);
      const temp = Number(preferred.proton_temperature);
      if (Number.isFinite(speed) && speed > 0) {
        solarWindSpeedKmS = Math.round(speed);
        solarWindDensityPcm3 = Number.isFinite(density) ? Number(density.toFixed(2)) : null;
        solarWindTempK = Number.isFinite(temp) ? Math.round(temp) : null;
        if (!updatedAt && preferred.time_tag) updatedAt = String(preferred.time_tag);
      }
    }
  }

  let imfBtNt: number | null = null;
  let imfBzNt: number | null = null;
  if (windMagRes.status === 'fulfilled' && Array.isArray(windMagRes.value) && windMagRes.value.length > 0) {
    const preferred =
      windMagRes.value.find((row: any) => row?.active && Number.isFinite(Number(row?.bt))) ||
      windMagRes.value.find((row: any) => Number.isFinite(Number(row?.bt)));
    if (preferred) {
      const bt = Number(preferred.bt);
      const bz = Number(preferred.bz_gsm ?? preferred.bz_gse);
      if (Number.isFinite(bt)) {
        imfBtNt = Number(bt.toFixed(1));
        imfBzNt = Number.isFinite(bz) ? Number(bz.toFixed(1)) : null;
      }
    }
  }

  let issData: LiveSpaceTelemetryPayload['iss'] = {
    latitude: null,
    longitude: null,
    altitudeKm: null,
    velocityKmH: null,
    visibility: null,
    timestampMs: null,
  };
  if (issRes.status === 'fulfilled' && issRes.value && Number.isFinite(Number(issRes.value.latitude))) {
    const v = issRes.value;
    issData = {
      latitude: Number(Number(v.latitude).toFixed(3)),
      longitude: Number(Number(v.longitude).toFixed(3)),
      altitudeKm: Number(Number(v.altitude).toFixed(1)),
      velocityKmH: Math.round(Number(v.velocity)),
      visibility: String(v.visibility || 'daylight'),
      timestampMs: Number(v.timestamp) ? Number(v.timestamp) * 1000 : nowMs,
    };
  }

  let dsnSummary: LiveSpaceTelemetryPayload['dsn'] = {
    activeCarriers: null,
    jwstStation: null,
    activeCraft: [],
  };
  if (dsnRes.status === 'fulfilled') {
    dsnSummary = summarizeDsnXml(dsnRes.value.xml);
  }

  const swpcLive = kpIndex !== null || xrayClass !== null || solarWindSpeedKmS !== null;
  const payload: LiveSpaceTelemetryPayload = {
    serverTimeMs: nowMs,
    serverTimeIso: new Date(nowMs).toISOString(),
    sourceHealth: {
      swpc: swpcLive,
      iss: issData.latitude !== null,
      dsn: dsnRes.status === 'fulfilled',
    },
    spaceWeather: {
      kpIndex,
      geomagneticScale: classifyKpStorm(kpIndex),
      xrayClass,
      xrayFlux,
      solarWindSpeedKmS,
      solarWindDensityPcm3,
      solarWindTempK,
      imfBtNt,
      imfBzNt,
      updatedAt,
    },
    iss: issData,
    dsn: dsnSummary,
  };

  telemetryCache = { data: payload, fetchedAtMs: nowMs };
  return payload;
}

app.get('/api/space/live-snapshot', async (_req, res) => {
  try {
    const snapshot = await collectLiveSpaceTelemetry();
    res.json(snapshot);
  } catch (error: any) {
    res.status(500).json({ error: error?.message || 'Failed to read live space telemetry' });
  }
});

app.get('/api/space/live-stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let closed = false;
  const pushSnapshot = async () => {
    if (closed) return;
    try {
      const snapshot = await collectLiveSpaceTelemetry();
      res.write(`event: telemetry\ndata: ${JSON.stringify(snapshot)}\n\n`);
    } catch {
      res.write(`event: heartbeat\ndata: ${JSON.stringify({ serverTimeMs: Date.now() })}\n\n`);
    }
  };

  await pushSnapshot();
  const timer = setInterval(pushSnapshot, 15_000);

  req.on('close', () => {
    closed = true;
    clearInterval(timer);
  });
});

// 6d. Real-Time NASA / SDO / DSCOVR EPIC / NOAA Live Imagery Ingestion Aggregator
interface IngestedSpaceImage {
  id: string;
  title: string;
  instrument: string;
  source: string;
  category: 'solar' | 'earth' | 'target' | 'corona';
  capturedAt: string;
  description: string;
  remoteUrl: string;
  imageUrl: string;
  externalUrl: string;
  nasaId?: string;
}

const TARGET_SEARCH_QUERY_MAP: Record<string, string> = {
  lhs475b: 'james webb exoplanet illustration spectrum',
  lhs475b_target: 'james webb exoplanet spectrum',
  k218b: 'k2-18b webb hycean exoplanet',
  k218b_target: 'k2-18b webb exoplanet',
  trappist1e: 'trappist-1 webb exoplanet system',
  trappist1e_target: 'trappist-1 exoplanet',
  gliese12b: 'exoplanet red dwarf webb',
  gliese12b_target: 'exoplanet webb transit',
  wasp39b: 'wasp-39b webb spectrum',
  wasp39b_target: 'wasp-39b webb',
  wasp96b: 'wasp-96b webb first spectrum',
  carina: 'webb carina nebula cosmic cliffs',
  pillars: 'webb pillars of creation',
  smacs0723: 'webb smacs 0723 deep field',
  m87: 'm87 black hole jet',
  m87jet: 'm87 relativistic jet black hole',
  jupiter: 'jupiter webb infrared aurora',
  jupiter_aurora: 'jupiter webb infrared',
  saturn: 'saturn webb cassini rings',
  saturn_target: 'saturn webb rings',
  orion_nebula: 'webb orion nebula trapezium',
  orion_m42_target: 'webb orion nebula bar',
  m42: 'orion nebula webb hubble',
  halley: 'halley comet nucleus giotto',
  halley_target: 'halley comet',
  voyager1: 'voyager 1 spacecraft interstellar',
  voyager1_target: 'voyager spacecraft interstellar',
  voyager2: 'voyager 2 neptune spacecraft',
  milkyway: 'milky way galactic center webb',
  milkyway_core_target: 'sagittarius a galactic center webb',
  sgr_a: 'sagittarius a black hole',
  andromeda: 'andromeda galaxy m31',
  mars: 'mars perseverance rover',
  artemis2: 'artemis orion moon',
  starship_hls: 'spacex starship artemis moon',
  starship_mars: 'mars starship orbit',
  methane_sat: 'earth atmosphere methane satellite',
  jwst: 'james webb space telescope mirror',
  sun: 'sdo solar flare corona',
  earth: 'dscovr epic earth',
  moon: 'lunar reconnaissance orbiter moon',
  apophis: 'asteroid apophis near earth',
};

const imageryCache = new Map<string, { bundle: any; fetchedAtMs: number }>();

app.get('/api/space/live-imagery', async (req, res) => {
  try {
    const rawTarget = String(req.query.target || 'jwst cosmic cliffs').trim();
    const mappedQuery = TARGET_SEARCH_QUERY_MAP[rawTarget.toLowerCase()] || rawTarget;
    const cacheKey = mappedQuery.toLowerCase();
    const now = Date.now();
    const cached = imageryCache.get(cacheKey);
    if (cached && now - cached.fetchedAtMs < 120_000) {
      return res.json(cached.bundle);
    }

    const bucketBucketStamp = new Date(now).toISOString().slice(0, 15); // changes ~10 mins for fresh SDO

    // 1. Live Near-Real-Time Solar & Space Weather Feeds (SDO + SOHO LASCO C3 + Aurora Oval)
    const liveSolarAndWeather: IngestedSpaceImage[] = [
      {
        id: 'sdo-aia-171',
        title: 'Sun · SDO AIA 171 Å (Extreme UV Corona)',
        instrument: 'NASA SDO / AIA 171 Å',
        source: 'NASA Goddard Solar Dynamics Observatory',
        category: 'solar',
        capturedAt: new Date(now).toISOString(),
        description: 'Near-real-time extreme ultraviolet view of solar magnetic coronal loops at ~600,000 K, updated continuously by SDO.',
        remoteUrl: `https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_0171.jpg?t=${encodeURIComponent(bucketBucketStamp)}`,
        imageUrl: toProxiedImageUrl('https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_0171.jpg'),
        externalUrl: 'https://sdo.gsfc.nasa.gov/data/',
      },
      {
        id: 'sdo-aia-304',
        title: 'Sun · SDO AIA 304 Å (Chromosphere & Prominences)',
        instrument: 'NASA SDO / AIA 304 Å',
        source: 'NASA Goddard Solar Dynamics Observatory',
        category: 'solar',
        capturedAt: new Date(now).toISOString(),
        description: 'Live 304 Å helium emission imaging highlighting solar filaments, coronal mass ejection launch regions, and active prominences.',
        remoteUrl: 'https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_0304.jpg',
        imageUrl: toProxiedImageUrl('https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_0304.jpg'),
        externalUrl: 'https://sdo.gsfc.nasa.gov/data/',
      },
      {
        id: 'sdo-hmi-ic',
        title: 'Sun · SDO HMI Visible Photosphere (Sunspots)',
        instrument: 'NASA SDO / HMI Continuum',
        source: 'NASA Goddard Solar Dynamics Observatory',
        category: 'solar',
        capturedAt: new Date(now).toISOString(),
        description: 'Continuum optical intensitygram showing active sunspot groups facing Earth right now.',
        remoteUrl: 'https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_HMIIC.jpg',
        imageUrl: toProxiedImageUrl('https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_HMIIC.jpg'),
        externalUrl: 'https://sdo.gsfc.nasa.gov/data/',
      },
      {
        id: 'soho-lasco-c3',
        title: 'SOHO LASCO C3 Wide-Field Coronagraph',
        instrument: 'ESA / NASA SOHO LASCO C3',
        source: 'NOAA SWPC / NASA L1',
        category: 'corona',
        capturedAt: new Date(now).toISOString(),
        description: 'Live L1 coronagraph blocking direct sunlight to track outgoing coronal mass ejections and sungrazing comets across 30 solar radii.',
        remoteUrl: 'https://services.swpc.noaa.gov/images/animations/lasco-c3/latest.jpg',
        imageUrl: toProxiedImageUrl('https://services.swpc.noaa.gov/images/animations/lasco-c3/latest.jpg'),
        externalUrl: 'https://www.swpc.noaa.gov/products/lasco-coronagraph',
      },
      {
        id: 'noaa-aurora-north',
        title: 'Live Auroral Oval Forecast (OVATION Prime)',
        instrument: 'NOAA SWPC OVATION',
        source: 'NOAA Space Weather Prediction Center',
        category: 'earth',
        capturedAt: new Date(now).toISOString(),
        description: 'Real-time geomagnetic aurora precipitation intensity model driven by live DSCOVR solar wind plasma measurements at L1.',
        remoteUrl: 'https://services.swpc.noaa.gov/images/aurora-forecast-northern-hemisphere.jpg',
        imageUrl: toProxiedImageUrl('https://services.swpc.noaa.gov/images/aurora-forecast-northern-hemisphere.jpg'),
        externalUrl: 'https://www.swpc.noaa.gov/products/aurora-30-minute-forecast',
      },
    ];

    // 2. Parallel Fetch: NASA DSCOVR EPIC Earth Latest + NASA Images & Video Library
    const [epicRes, nasaSearchRes] = await Promise.allSettled([
      fetch('https://epic.gsfc.nasa.gov/api/natural', {
        signal: AbortSignal.timeout(4500),
      }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`EPIC ${r.status}`)))),
      fetch(
        `https://images-api.nasa.gov/search?q=${encodeURIComponent(mappedQuery)}&media_type=image&page_size=12`,
        { signal: AbortSignal.timeout(5000) }
      ).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`NASA Images ${r.status}`)))),
    ]);

    let epicFrame: IngestedSpaceImage | null = null;
    if (epicRes.status === 'fulfilled' && Array.isArray(epicRes.value) && epicRes.value.length > 0) {
      const latestEpic = epicRes.value[0];
      const dateStr = String(latestEpic.date || '').slice(0, 10); // YYYY-MM-DD
      const parts = dateStr.split('-');
      if (parts.length === 3 && latestEpic.image) {
        const epicRemote = `https://epic.gsfc.nasa.gov/archive/natural/${parts[0]}/${parts[1]}/${parts[2]}/jpg/${latestEpic.image}.jpg`;
        const lat = latestEpic.centroid_coordinates?.lat;
        const lon = latestEpic.centroid_coordinates?.lon;
        epicFrame = {
          id: `epic-${latestEpic.identifier || latestEpic.image}`,
          title: 'Earth · DSCOVR EPIC Full Sunlit Disk (L1)',
          instrument: 'NASA DSCOVR / EPIC Polychromatic',
          source: 'NASA DSCOVR Lagrange L1 Observatory',
          category: 'earth',
          capturedAt: String(latestEpic.date || new Date(now).toISOString()),
          description:
            lat !== undefined && lon !== undefined
              ? `Live Earth observation from 1.5 million km sunward at L1 · Centered over ${Number(lat).toFixed(1)}°, ${Number(lon).toFixed(1)}°.`
              : String(latestEpic.caption || 'Latest sunlit Earth capture from DSCOVR EPIC at Sun–Earth L1.'),
          remoteUrl: epicRemote,
          imageUrl: toProxiedImageUrl(epicRemote),
          externalUrl: 'https://epic.gsfc.nasa.gov/',
        };
      }
    }

    const targetImages: IngestedSpaceImage[] = [];
    if (nasaSearchRes.status === 'fulfilled' && nasaSearchRes.value?.collection?.items) {
      const items = nasaSearchRes.value.collection.items as any[];
      for (const item of items) {
        const meta = item?.data?.[0];
        const previewHref = item?.links?.find((l: any) => l?.rel === 'preview' && typeof l?.href === 'string')?.href;
        if (!meta || !previewHref) continue;
        const secureRemote = previewHref.replace(/^http:\/\//i, 'https://');
        if (!isAllowedImageryUrl(secureRemote)) continue;

        targetImages.push({
          id: `nasa-${meta.nasa_id || targetImages.length}`,
          title: String(meta.title || 'NASA Observation'),
          instrument: String(meta.center || 'NASA Archive'),
          source: `NASA Image Library (${meta.center || 'HQ'})`,
          category: 'target',
          capturedAt: String(meta.date_created || ''),
          description: String(meta.description || meta.title || '').replace(/<[^>]+>/g, '').slice(0, 320),
          remoteUrl: secureRemote,
          imageUrl: toProxiedImageUrl(secureRemote),
          externalUrl: `https://images.nasa.gov/details/${encodeURIComponent(String(meta.nasa_id || ''))}`,
          nasaId: String(meta.nasa_id || ''),
        });
        if (targetImages.length >= 8) break;
      }
    }

    const bundle = {
      generatedAt: new Date(now).toISOString(),
      query: mappedQuery,
      rawTarget,
      sourceStatus: {
        sdoLive: true,
        epicLive: epicFrame !== null,
        nasaLibraryLive: targetImages.length > 0,
      },
      earthLive: epicFrame,
      liveFeeds: epicFrame ? [epicFrame, ...liveSolarAndWeather] : liveSolarAndWeather,
      targetImages,
    };

    if (imageryCache.size > 40) {
      const oldestKey = imageryCache.keys().next().value;
      if (oldestKey) imageryCache.delete(oldestKey);
    }
    imageryCache.set(cacheKey, { bundle, fetchedAtMs: now });

    res.json(bundle);
  } catch (error: any) {
    console.error('Live imagery aggregation error:', error);
    res.status(500).json({ error: error?.message || 'Failed to ingest real-time space imagery' });
  }
});

// Mount Vite middleware in development or serve static files in production
if (process.env.NODE_ENV !== 'production') {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true, port: 3000, host: '0.0.0.0' },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static(path.join(__dirname, 'dist')));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(__dirname, 'dist', 'index.html'));
  });
}

server.listen(PORT, () => {
  console.log(`🚀 Server listening on http://0.0.0.0:${PORT}`);
});
