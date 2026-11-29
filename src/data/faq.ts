export interface FAQItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

export const AETHEROS_FAQ_ITEMS: FAQItem[] = [
  {
    id: 'devices-controls',
    category: 'Controls & Devices',
    question: 'How do I navigate the 3D universe on mobile, tablet, PC, or Mac?',
    answer:
      'On phones and tablets, drag with one finger to orbit around any target and pinch with two fingers to zoom in or pan across the Milky Way. On Windows PC and Mac, left-drag rotates, scroll wheel or two-finger trackpad pinches zoom across Solar System to Deep Space scales, right-drag pans, "/" opens the AI Guide, and "H" toggles clean Zen HUD mode.',
  },
  {
    id: 'ai-guide',
    category: 'AetherAI Space Guide',
    question: 'What can I ask the real-time AetherAI Space Guide?',
    answer:
      'You can type or speak natural requests such as "Fly to Voyager 1", "Show Halley’s Comet in 1986", "What am I looking at?", "Show Earth near-miss asteroids", "Open JWST 4D Optics on Orion Nebula", or "What is happening in space right now?". AetherAI moves your camera or simulation clock directly and explains live telemetry.',
  },
  {
    id: 'voyager-tracking',
    category: 'Voyager Interstellar',
    question: 'How does real-time Voyager 1 and Voyager 2 tracking work?',
    answer:
      'Toggle the Voyager category in the sidebar or mobile strip, or tap Voyager 1 / Voyager 2 in the preset bar. Both spacecraft compute heliocentric and Earth distances in AU and billions of kilometers in real time, alongside one-way and round-trip X-band radio light travel time, RTG power, and Canberra DSS-43 DSN link metadata.',
  },
  {
    id: 'halley-comet',
    category: 'Comets & History',
    question: 'Can I simulate 1P/Halley’s 1986 perihelion and its 2061 return?',
    answer:
      'Yes. Select 1P/Halley in search or the quick bar to inspect its historical retrograde orbital elements (q = 0.586 AU, e = 0.96714, P = 75.32 yr). Use the "1986 Perihelion" or "2061 Return" jump buttons inside the object inspector or footer timeline to watch its twin anti-solar ion and dust tails react dynamically to solar distance.',
  },
  {
    id: 'near-miss',
    category: 'Near-Miss NEOs & Meteors',
    question: 'What are the Near-Miss objects and how is Lunar Distance (LD) measured?',
    answer:
      'The Near-Miss layer tracks Earth close-approach asteroids and meteoroid streams including 99942 Apophis (31,600 km in April 2029), 367943 Duende (27,700 km in 2013), ultra-close pass 2023 BU (3,600 km), 2024 YR4, and the annual Perseid stream from Comet 109P/Swift–Tuttle. One Lunar Distance (1 LD) equals 384,400 km; passes under 0.1 LD cross inside geostationary satellite orbits.',
  },
  {
    id: 'jwst-4d',
    category: 'JWST 4D Optics',
    question: 'How do I switch from 3D space to the JWST 4D infrared viewfinder?',
    answer:
      'Tap "JWST 4D Optics" in the top bar or click "Live 4D Feed" inside any selected target’s inspector panel. You can sweep infrared wavelengths from 0.6 to 28.0 µm across NIRCam, NIRSpec, and MIRI, toggle real-time spectroscopy overlays, and monitor automatic 60 FPS Level-of-Detail (Auto-LOD) optimization.',
  },
  {
    id: 'snapshots-logbook',
    category: 'Persistence & Sharing',
    question: 'How do I save telescope snapshots and physics experiments?',
    answer:
      'Open "Observatory Ops → Mission Logbook (Firestore)" to save snapshots of your current target, UTC timestamp, gimbal attitude, and field notes across sessions. You can also explore gravitational constants and transit noise in "Science Tools → Physics Sandbox" or export spectral datasets in FITS format.',
  },
];
