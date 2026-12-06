// Farlight Atlas v2 — configuration: constants and the Veridia Reach map.
// Pure data, no imports. World plane is x (east) / z (south); north is -z.
export const CFG = {
  solSeconds: 360,
  fuelMax: 100,
  thrustCost: 2.0,      // fuel per second at full thrust
  brakeCost: 1.5,       // fuel per second while braking
  scanCost: 3,          // fuel per scan
  scanCooldown: 2.0,    // seconds between scans
  scanRadius: 750,      // scan finds hidden things inside this radius
  surveyTime: 2.2,      // seconds inside an orbit ring to finish a survey
  surveyPad: 110,       // orbit ring outer edge beyond the world's radius
  surveySpeedMax: 120,  // ship must be slower than this to survey
  mawDrain: 4,          // fuel per second drunk by The Maw
  mawDrainRadius: 260,  // inside this, The Maw drinks fuel
  mawPullRadius: 340,   // inside this, The Maw pulls the ship
  mawPull: 34,          // pull acceleration, units per second squared
  refuelRate: 22,       // fuel per second at Meridian Gate
  refuelRadius: 130,    // docked distance for refuel
  maxSpeed: 380,        // ship top speed, units per second
  thrustAccel: 250,     // thrust acceleration
  rangePerFuel: 14,     // world units of range per 1 fuel
  dataPerWorld: 18,
  dataCache: 12,
  salvagePerWorld: 40,
  salvageCache: 30,
  viewWidth: 1280,
  viewHeight: 800,
};

// The nine worlds of Veridia Reach. `reveals` names what surveying this
// world discloses. Hidden worlds and the cache start unrevealed.
export const WORLDS = [
  { id: 'cinderfall', name: 'Cinderfall', x: -700, z: -500, radius: 90,
    color: '#e25822', dark: '#5a1a05', glow: '#ff8c42', kind: 'lava',
    data: 18, salvage: 40, hidden: false, reveals: null,
    blurb: 'A lava world, its seas still cooling.' },
  { id: 'verdant', name: 'Verdant Kite', x: 650, z: -620, radius: 80,
    color: '#3fae5a', dark: '#0d3319', glow: '#7be495', kind: 'green',
    data: 18, salvage: 40, hidden: false, reveals: null,
    blurb: 'A green kite of a world, windswept and kind.' },
  { id: 'choir', name: 'Choir of Ice', x: -950, z: 350, radius: 150,
    color: '#a8d8e8', dark: '#274b5e', glow: '#cfeefc', kind: 'ice', ringed: true,
    data: 18, salvage: 40, hidden: false, reveals: null,
    blurb: 'A ringed ice giant, singing in the dark.' },
  { id: 'rusthollow', name: 'Rusthollow', x: 750, z: 420, radius: 85,
    color: '#b5651d', dark: '#3d1e08', glow: '#e09a5a', kind: 'rust',
    data: 18, salvage: 40, hidden: false, reveals: 'cache',
    blurb: 'A rust desert. Something glints beneath it.' },
  { id: 'pale', name: 'The Pale', x: -350, z: 800, radius: 75,
    color: '#d8d8c8', dark: '#55554a', glow: '#f2f2e2', kind: 'pale',
    data: 18, salvage: 40, hidden: false, reveals: 'whisper',
    blurb: 'A pale world, quiet as held breath.' },
  { id: 'tideglass', name: 'Tideglass', x: 300, z: 900, radius: 85,
    color: '#2e86c1', dark: '#0a2a44', glow: '#6db3e8', kind: 'ocean',
    data: 18, salvage: 40, hidden: false, reveals: null,
    blurb: 'An ocean world under a glass sky.' },
  { id: 'beacon', name: 'Farlight Beacon', x: 1100, z: -100, radius: 60,
    color: '#ffd94d', dark: '#5e4a00', glow: '#ffe98a', kind: 'beacon',
    data: 18, salvage: 40, hidden: false, reveals: 'haven',
    blurb: 'An old beacon, still burning.' },
  { id: 'whisper', name: 'The Whisper', x: -1200, z: -750, radius: 70,
    color: '#9b7ed9', dark: '#2c1a52', glow: '#c9aef2', kind: 'violet',
    data: 18, salvage: 40, hidden: true, reveals: null,
    blurb: 'A violet world that answers when called.' },
  { id: 'haven', name: "Haven's Echo", x: 1250, z: 650, radius: 80,
    color: '#58c98a', dark: '#123d26', glow: '#8fe6b0', kind: 'haven',
    data: 18, salvage: 40, hidden: true, reveals: null,
    blurb: 'A green echo of home, hidden until now.' },
];

export const CACHE = {
  id: 'cache', name: 'Fuel Cache Alpha', x: 950, z: -450, radius: 34,
  color: '#ffd94d', dark: '#5e4a00', glow: '#ffe98a',
  data: 12, salvage: 30, hidden: true,
  blurb: 'A supply cache, left by an earlier survey.',
};

export const GATE = { id: 'gate', name: 'Meridian Gate', x: 0, z: 0, radius: 46 };
export const MAW = { id: 'maw', name: 'The Maw', x: 0, z: -1100, radius: 92 };

// How much data the whole atlas holds: nine worlds plus the hidden cache.
export const DATA_TARGET = 9 * CFG.dataPerWorld + CFG.dataCache; // 174
