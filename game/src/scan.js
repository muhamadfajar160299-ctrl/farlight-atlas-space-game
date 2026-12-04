// scan.js — the long-range scan and the survey: the two verbs that turn
// flying into exploring. A scan pings the dark and answers with what it
// finds; a survey is earned by holding a steady orbit, and a discovery
// can rewrite the map by revealing a place that was not there before.

import { SCAN, SURVEY_SECONDS, MAW, GATE, CACHE_FUEL, SALVAGE } from "./config.js";

// One scan ping: { x, y, age, maxAge }. Rendered as an expanding ring.
export function makeScanState() {
  return { cooldown: 0, pings: [], surveyTarget: null, surveyProgress: 0 };
}

// Fire a scan from the ship. Returns a note for the log, or null when the
// scan cannot fire (cooling down, or the tanks are dry).
export function fireScan(scan, ship, world, log) {
  if (scan.cooldown > 0) return null;
  if (ship.fuel < SCAN.fuelCost) {
    log.add("SCAN FAILED — not enough fuel for a ping.", "warn");
    return null;
  }
  ship.fuel = Math.max(0, ship.fuel - SCAN.fuelCost);
  scan.cooldown = SCAN.cooldownSeconds;
  scan.pings.push({ x: ship.x, y: ship.y, age: 0, maxAge: SCAN.ringSeconds });

  const found = [];
  for (const s of world.sites) {
    if (!s.hidden || s.found) continue;
    const d = Math.hypot(s.x - ship.x, s.y - ship.y);
    if (d <= SCAN.radius) {
      s.hidden = false;
      found.push(s);
    }
  }
  if (found.length === 0) {
    log.add("Scan ping — nothing new inside range. The dark keeps its secrets.", "scan");
    return "empty";
  }
  for (const s of found) {
    log.add(`Scan contact: ${s.name} — ${s.kind} at bearing ${bearing(ship, s)}.`, "scan");
  }
  return "found";
}

function bearing(ship, s) {
  const deg = (Math.atan2(s.y - ship.y, s.x - ship.x) * 180) / Math.PI;
  const compass = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
  const idx = Math.round(((deg + 360) % 360) / 45) % 8;
  return compass[idx];
}

// Advance pings and the survey. Returns events the main loop turns into
// log lines, sounds and map changes: [{ type, site }].
export function stepScan(scan, ship, world, dt, log) {
  const events = [];
  scan.cooldown = Math.max(0, scan.cooldown - dt);
  for (const p of scan.pings) p.age += dt;
  scan.pings = scan.pings.filter((p) => p.age < p.maxAge);

  // The Maw drinks fuel from the careless.
  const maw = world.sites.find((s) => s.id === "the-maw");
  if (maw && !maw.hidden) {
    const d = Math.hypot(maw.x - ship.x, maw.y - ship.y);
    if (d < MAW.drainRadius && ship.fuel > 0) {
      ship.fuel = Math.max(0, ship.fuel - MAW.drainPerSecond * dt);
      if (!scan.mawWarned) {
        scan.mawWarned = true;
        log.add("WARNING — The Maw is drinking your fuel. Break away!", "warn");
        events.push({ type: "maw-warning", site: maw });
      }
    } else if (d > MAW.drainRadius + 120) {
      scan.mawWarned = false;
    }
  }

  // Docked at Meridian Gate, the tanks fill themselves.
  const gate = world.sites.find((s) => s.id === "meridian-gate");
  if (gate) {
    const d = Math.hypot(gate.x - ship.x, gate.y - ship.y);
    if (d < GATE.refuelRadius) {
      ship.fuel = Math.min(100, ship.fuel + GATE.refuelPerSecond * dt);
    }
  }

  // Survey: the nearest visible, uncharted site inside its orbit ring.
  let target = null;
  let best = Infinity;
  for (const s of world.sites) {
    if (s.hidden || s.found || s.id === "meridian-gate") continue;
    const d = Math.hypot(s.x - ship.x, s.y - ship.y);
    const orbit = s.radius + 110;
    if (d < orbit && d < best) {
      best = d;
      target = s;
    }
  }
  if (target !== scan.surveyTarget) {
    scan.surveyTarget = target;
    scan.surveyProgress = 0;
  }
  if (target) {
    scan.surveyProgress += dt;
    if (scan.surveyProgress >= SURVEY_SECONDS) {
      events.push({ type: "discovered", site: target });
      scan.surveyTarget = null;
      scan.surveyProgress = 0;
    }
  }
  return events;
}

// Apply a discovery: mark the site, pay its salvage and data, and run the
// hook that lets one find change the next move.
export function applyDiscovery(world, site, state) {
  site.found = true;
  state.salvage += SALVAGE[site.kind] || 30;
  state.data += site.data;

  if (site.kind === "cache") {
    state.ship.fuel = Math.min(100, state.ship.fuel + CACHE_FUEL);
    return `Fuel cache tapped — +${CACHE_FUEL} fuel. The tanks sing again.`;
  }
  if (site.effect === "revealCache") {
    const cache = world.sites.find((s) => s.id === "cache-alpha" && s.hidden);
    if (cache) {
      cache.hidden = false;
      return `${site.name} charted. Its manifest points at a fuel cache — marked on the map.`;
    }
  }
  if (site.effect === "revealWhisper") {
    const whisper = world.sites.find((s) => s.id === "the-whisper");
    if (whisper && whisper.hidden) {
      whisper.hidden = false;
      return `${site.name} charted. The ruins point at a signal — The Whisper, marked on the map.`;
    }
  }
  if (site.effect === "revealHaven") {
    const haven = world.sites.find((s) => s.id === "havens-echo");
    if (haven && haven.hidden) {
      haven.hidden = false;
      return `${site.name} charted. Its hymn carries a course — Haven's Echo, marked on the map.`;
    }
  }
  return `${site.name} charted. ${site.flavor}`;
}
