// Farlight Atlas v2 — the game itself: state, the loop, screens, demo
// presets for screenshots, and the debug hook the playtest reads.
import { CFG, DATA_TARGET } from './config.js';
import { buildWorlds, surveyPercent, allCharted } from './world.js';
import { createShip, stepShip, shipSpeed, fuelFor } from './ship.js';
import { surveyTarget, stepSurvey, scan, stepHazards, costFor } from './survey.js';
import { makeCamera, updateCamera, renderFrame, project } from './render.js';
import { bindHud, logAdd, showBanner, updateHud, showEnd, showTitle } from './hud.js';
import { createAudio } from './audio.js';
import { createInput, bindInput } from './input.js';

function createState() {
  const w = buildWorlds();
  const state = {
    ...w,
    data: 0,
    salvage: 0,
    timeLeft: CFG.solSeconds,
    elapsed: 0,
    logLines: [],
    logDirty: false,
    bannerShown: null,
    scanCooldown: 0,
    scanPulse: 0,
    mawWarned: false,
    docked: false,
    mawActive: false,
    phase: 'title',
    outcome: null,
  };
  state.log = (text) => logAdd(state, text);
  state.banner = (text, kind) => showBanner(state, text, kind);
  return state;
}

const params = new URLSearchParams(window.location.search);
const DEMO = params.get('demo') || null; // cover | howto | maw | atlas
const FROZEN = DEMO !== null && DEMO !== 'howto';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const ui = bindHud();
const audio = createAudio();
const input = createInput();
const state = createState();
const ship = createShip();
const cam = makeCamera();
const particles = [];
let lastT = 0;
let warnAt = 0;

function setCourse(point, place) {
  if (state.phase !== 'playing') return;
  // Route to the near edge of the place, not its core: for a world that is
  // the survey ring, for the gate the refuel apron — the autopilot stops
  // where the work happens instead of inside the planet.
  let tx = point.x, tz = point.z;
  if (place && place.radius) {
    const dx = place.x - ship.x, dz = place.z - ship.z;
    const d = Math.hypot(dx, dz) || 1;
    const stand = place.radius + 45;
    tx = place.x - (dx / d) * stand;
    tz = place.z - (dz / d) * stand;
  }
  ship.course = { x: tx, z: tz, label: place ? place.name : 'COURSE', place: place || null };
  if (place) {
    const c = costFor(ship, place);
    state.log(`Course set: ${place.name} — ${c.distance} u, ~${c.fuel} fuel`);
  } else {
    state.log(`Course set — ${Math.round(Math.hypot(point.x - ship.x, point.z - ship.z))} u`);
  }
}

function doScan() {
  if (state.phase !== 'playing') return;
  const r = scan(state, ship);
  if (r === 'found') audio.chime();
  else if (r === 'empty') audio.scanPing();
  else if (r === 'nofuel') state.log('Not enough fuel to scan');
}

function endGame(outcome) {
  if (state.phase === 'done') return;
  state.phase = 'done';
  state.outcome = outcome;
  audio.setThrust(false);
  if (outcome === 'complete') {
    state.log('ATLAS COMPLETE — the Reach is charted');
    audio.chime();
  } else {
    state.log(`Sol over — atlas ${surveyPercent(state)}% charted`);
  }
  showEnd(ui, state, outcome);
}

function startGame() {
  if (state.phase !== 'title') return;
  state.phase = 'playing';
  audio.ensure();
  ui.titleScreen.classList.remove('show');
  state.log('Sol started — chart the Reach. Fuel is your route budget.');
  state.banner('Chart 9 worlds + the hidden cache — 1 sol, 360 seconds', 'info');
}

// Staged states for the four screenshots. Frozen: the loop renders but
// does not advance time or physics, so the moment stays put.
function applyDemo() {
  if (!DEMO) return;
  if (DEMO === 'howto') {
    showTitle(ui);
    return;
  }
  state.phase = 'playing';
  ui.titleScreen.classList.remove('show');
  if (DEMO === 'cover') {
    cam.zoom = 1.55;
    const choir = state.worlds.find((w) => w.id === 'choir');
    // A dense moment: surveying the ringed giant while a cache was just
    // found and the Maw looms in the distance.
    const rust = state.worlds.find((w) => w.id === 'rusthollow');
    rust.charted = true;
    state.data += rust.data;
    state.salvage += rust.salvage;
    state.cache.revealed = true;
    ship.x = choir.x - 190;
    ship.z = choir.z - 60;
    ship.vx = 12; ship.vz = -8;
    ship.fuel = 63;
    state.timeLeft = 252;
    choir.survey = 0.8;
    state.log('Sol started — chart the Reach. Fuel is your route budget.');
    state.log('Rusthollow CHARTED — +18 data, +40 salvage');
    state.log('DISCOVERY — Rusthollow points to Fuel Cache Alpha');
    state.log('Course set: Choir of Ice — 199 u, ~14 fuel');
    state.bannerShown = { text: 'DISCOVERY — Rusthollow points to Fuel Cache Alpha', kind: 'discovery', until: 1e9 };
    state.elapsed = 0;
    ship.course = { x: -950, z: 350, label: 'CHOIR OF ICE', place: choir };
  } else if (DEMO === 'maw') {
    ship.x = 0;
    ship.z = -880;
    ship.vx = 0; ship.vz = 190;
    ship.heading = Math.PI;
    ship.thrusting = true;
    ship.fuel = 41;
    state.timeLeft = 185;
    state.mawActive = true;
    state.log('Sol started — chart the Reach. Fuel is your route budget.');
    state.log('WARNING — The Maw is drinking your fuel');
    state.bannerShown = { text: 'WARNING — The Maw is drinking your fuel', kind: 'warn', until: 1e9 };
    state.elapsed = 0;
  } else if (DEMO === 'atlas') {
    for (const p of [...state.worlds, state.cache]) {
      p.revealed = true;
      p.charted = true;
      p.survey = 1;
    }
    state.data = DATA_TARGET;
    state.salvage = 390;
    state.timeLeft = 83;
    state.elapsed = 0;
    state.log('Sol started — chart the Reach. Fuel is your route budget.');
    state.log("Haven's Echo CHARTED — +18 data, +40 salvage");
    endGame('complete');
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000 || 0.016);
  lastT = now;
  const t = now / 1000;
  state.elapsed += dt;

  if (state.phase === 'playing' && !FROZEN) {
    state.timeLeft -= dt;
    state.scanCooldown = Math.max(0, state.scanCooldown - dt);
    state.scanPulse = Math.max(0, state.scanPulse - dt * 0.8);
    const spent = stepShip(ship, input.keys, dt);
    ship.fuel = Math.max(0, ship.fuel - spent);
    const hz = stepHazards(state, ship, dt);
    state.mawActive = hz.warned;
    if (hz.warned && t - warnAt > 1.2) { warnAt = t; audio.warn(); }
    const res = stepSurvey(state, ship, dt);
    if (res) audio.chime();
    // Thrust particles.
    if (ship.thrusting) {
      for (let i = 0; i < 2; i++) {
        particles.push({
          x: ship.x - Math.sin(ship.thrustDir) * 24 + (Math.random() - 0.5) * 14,
          z: ship.z + Math.cos(ship.thrustDir) * 24 + (Math.random() - 0.5) * 14,
          life: 0.7,
        });
      }
    }
    for (const p of particles) p.life -= dt * 1.4;
    for (let i = particles.length - 1; i >= 0; i--) {
      if (particles[i].life <= 0) particles.splice(i, 1);
    }
    audio.setThrust(ship.thrusting);
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      endGame('time');
    } else if (allCharted(state)) {
      endGame('complete');
    }
  }

  updateCamera(cam, ship, dt, !cam.snapped);
  const target = state.phase === 'playing' ? surveyTarget(state, ship) : null;
  renderFrame(ctx, { state, ship, cam, t, surveyTarget: target, particles });
  updateHud(ui, state, ship, input.hover);
  requestAnimationFrame(frame);
}

bindInput(canvas, cam, state, ship, input, {
  onCourse: setCourse,
  onScan: doScan,
  onAnyInput: () => audio.ensure(),
});
ui.startBtn.addEventListener('click', startGame);
ui.againBtn.addEventListener('click', () => window.location.reload());

applyDemo();
if (!DEMO) showTitle(ui);
requestAnimationFrame(frame);

// Debug hook for the playtest: state, ship, a projector, nothing else.
window.ATLAS = {
  state, ship, version: 2,
  project: (x, z) => project(cam, x, 0, z),
};
