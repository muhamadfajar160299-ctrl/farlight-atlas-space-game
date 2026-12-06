// Farlight Atlas v2 — survey, scan, refuel and hazards: the decisions that
// spend fuel and time. Operates on the run state and the ship; the state
// carries its own log() and banner() helpers (attached by main.js).
import { CFG } from './config.js';
import { surveyables, discoveryFor, dist } from './world.js';

// The place whose orbit ring the ship is inside right now, slow enough to
// survey — or null. The ring is a band around the place, not its surface.
export function surveyTarget(state, ship) {
  for (const place of surveyables(state)) {
    if (!place.revealed || place.charted) continue;
    const d = dist(ship.x, ship.z, place.x, place.z);
    const inner = place.radius * 0.85;
    const outer = place.radius + CFG.surveyPad;
    if (d >= inner && d <= outer) return place;
  }
  return null;
}

// Advance the survey. Leaving the ring, or flying too fast through it,
// resets the progress — a survey is a slow orbit, not a flyby.
export function stepSurvey(state, ship, dt) {
  const speed = Math.hypot(ship.vx, ship.vz);
  const target = surveyTarget(state, ship);
  for (const place of surveyables(state)) {
    // A charted place keeps survey = 1 as its finished record; only an
    // unfinished place loses its progress when the ship leaves its ring.
    if (place !== target && !place.charted) place.survey = 0;
  }
  if (!target) return null;
  if (speed > CFG.surveySpeedMax) {
    target.survey = 0;
    return null;
  }
  target.survey += dt / CFG.surveyTime;
  if (target.survey < 1) return null;
  target.survey = 1;
  target.charted = true;
  state.data += target.data;
  state.salvage += target.salvage;
  state.log(`${target.name} CHARTED — +${target.data} data, +${target.salvage} salvage`);
  state.banner(`${target.name} CHARTED — +${target.data} data, +${target.salvage} salvage`, 'good');
  const found = discoveryFor(state, target);
  if (found) {
    state.log(`DISCOVERY — ${target.name} points to ${found.name}`);
    state.banner(`DISCOVERY — ${target.name} points to ${found.name}`, 'discovery');
  }
  return { surveyed: target, discovered: found };
}

// The scan (E key). Reveals the nearest hidden place inside scan range.
export function scan(state, ship) {
  if (state.scanCooldown > 0) return 'cooldown';
  if (ship.fuel < CFG.scanCost) return 'nofuel';
  ship.fuel -= CFG.scanCost;
  state.scanCooldown = CFG.scanCooldown;
  state.scanPulse = 1; // render draws the expanding ring while this fades
  let best = null;
  let bestD = Infinity;
  for (const place of surveyables(state)) {
    if (place.revealed) continue;
    const d = dist(ship.x, ship.z, place.x, place.z);
    if (d < CFG.scanRadius && d < bestD) { best = place; bestD = d; }
  }
  if (best) {
    best.revealed = true;
    state.log(`Scan contact: ${best.name} — ${best.blurb}`);
    state.banner(`SCAN CONTACT — ${best.name} found`, 'discovery');
    return 'found';
  }
  state.log('Scan: no contacts in range');
  return 'empty';
}

// The Maw drinks fuel up close and pulls the ship toward it. Meridian
// Gate refuels a docked ship. Returns what happened this step.
export function stepHazards(state, ship, dt) {
  const out = { drained: 0, refueling: false, warned: false };
  const mawD = dist(ship.x, ship.z, state.maw.x, state.maw.z);
  if (mawD < CFG.mawPullRadius) {
    const pull = CFG.mawPull * (1 - mawD / CFG.mawPullRadius) + 8;
    const dx = (state.maw.x - ship.x) / mawD;
    const dz = (state.maw.z - ship.z) / mawD;
    ship.vx += dx * pull * dt;
    ship.vz += dz * pull * dt;
  }
  if (mawD < CFG.mawDrainRadius) {
    const drain = CFG.mawDrain * dt;
    ship.fuel = Math.max(0, ship.fuel - drain);
    out.drained = drain;
    out.warned = true;
    if (!state.mawWarned) {
      state.mawWarned = true;
      state.log('WARNING — The Maw is drinking your fuel');
    }
  } else {
    state.mawWarned = false;
  }
  const gateD = dist(ship.x, ship.z, state.gate.x, state.gate.z);
  if (gateD < CFG.refuelRadius) {
    if (ship.fuel < CFG.fuelMax) {
      ship.fuel = Math.min(CFG.fuelMax, ship.fuel + CFG.refuelRate * dt);
      out.refueling = true;
      if (!state.docked) {
        state.docked = true;
        state.log('Docked at Meridian Gate — refueling');
      }
    }
  } else {
    state.docked = false;
  }
  return out;
}

// The cost readout for a place: distance and the fuel a straight flight
// there would take. `within` says whether the fuel on board covers it.
export function costFor(ship, place) {
  const d = dist(ship.x, ship.z, place.x, place.z);
  const fuel = d / CFG.rangePerFuel;
  return { distance: Math.round(d), fuel: Math.round(fuel), within: fuel <= ship.fuel };
}
