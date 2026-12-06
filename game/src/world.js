// Farlight Atlas v2 — world state: the nine worlds, the hidden cache, the
// gate and The Maw, as the run sees them. Discovery reveals hidden places.
import { WORLDS, CACHE, GATE, MAW, DATA_TARGET } from './config.js';

// Fresh runtime state for one sol. Nothing here is shared between runs.
export function buildWorlds() {
  const worlds = WORLDS.map((w) => ({
    ...w,
    revealed: !w.hidden,
    charted: false,
    survey: 0, // 0..1 progress inside the orbit ring
  }));
  const cache = { ...CACHE, revealed: false, charted: false, survey: 0 };
  return { worlds, cache, gate: { ...GATE, revealed: true }, maw: { ...MAW } };
}

export function dataTarget() {
  return DATA_TARGET;
}

// Every surveyable place: the nine worlds plus the hidden cache.
export function surveyables(state) {
  return [...state.worlds, state.cache];
}

// Places the player can see right now (hidden ones stay off the map).
// The gate is not surveyable, but it is a place you route to, so clicks
// and hovers must find it too.
export function visiblePlaces(state) {
  return [...surveyables(state).filter((p) => p.revealed), state.gate];
}

// How far the atlas has come: charted places over all surveyable places.
export function surveyPercent(state) {
  const places = surveyables(state);
  const done = places.filter((p) => p.charted).length;
  return Math.round((done / places.length) * 100);
}

export function allCharted(state) {
  return surveyables(state).every((p) => p.charted);
}

// What surveying `place` discloses, if anything. Returns the revealed
// place (world or cache) or null.
export function discoveryFor(state, place) {
  if (!place.reveals) return null;
  if (place.reveals === 'cache') {
    if (state.cache.revealed) return null;
    state.cache.revealed = true;
    return state.cache;
  }
  const target = state.worlds.find((w) => w.id === place.reveals);
  if (!target || target.revealed) return null;
  target.revealed = true;
  return target;
}

export function findPlace(state, id) {
  if (id === 'cache') return state.cache;
  return state.worlds.find((w) => w.id === id) || null;
}

// Distance on the plane between two points.
export function dist(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}
