// demo.js — scripted starting states for the maker's screenshots. Each
// preset sets up a real game state through the same code the player runs
// through — a ship, a scan, a survey in progress, a log with entries —
// then freezes the mission clock so the frame holds still for the shot.
// The game itself never reads these presets unless ?shot= is in the URL.

import { SURVEY_SECONDS } from "./config.js";

// Apply a preset by name. Returns true when a preset matched.
export function applyShotPreset(state, name) {
  const { world, ship, scan, log, audio } = state;
  audio.muted = true;
  if (name === "start") {
    state.phase = "title";
    return true;
  }
  if (name === "orbit") {
    const site = world.sites.find((s) => s.id === "choir-of-ice");
    placeShipNear(ship, site, 0.6);
    scan.surveyTarget = site;
    scan.surveyProgress = SURVEY_SECONDS * 0.55;
    state.phase = "playing";
    state.timeLeft = 262;
    log.timeLeft = state.timeLeft;
    ship.fuel = 74;
    state.salvage = 135;
    state.data = 39;
    log.add("Cinderfall charted. A lava world still cooling.", "find");
    log.add("Tideglass charted. Something glows beneath the ice.", "find");
    log.add("Scan contact: Choir of Ice — planet at bearing NE.", "scan");
    log.add("Surveying Choir of Ice — hold the orbit ring.", "info");
    return true;
  }
  if (name === "peak") {
    const beacon = world.sites.find((s) => s.id === "farlight-beacon");
    const maw = world.sites.find((s) => s.id === "the-maw");
    const haven = world.sites.find((s) => s.id === "havens-echo");
    haven.hidden = false;
    placeShipNear(ship, beacon, 0.5);
    ship.angle = Math.atan2(maw.y - ship.y, maw.x - ship.x);
    scan.pings.push({ x: ship.x, y: ship.y, age: 0.55, maxAge: 1.4 });
    scan.surveyTarget = beacon;
    scan.surveyProgress = SURVEY_SECONDS * 0.8;
    state.phase = "playing";
    state.timeLeft = 252;
    log.timeLeft = state.timeLeft;
    ship.fuel = 58;
    state.salvage = 310;
    state.data = 86;
    log.add("Rusthollow charted. Its manifest points at a fuel cache.", "find");
    log.add("Fuel Cache Alpha tapped — +40 fuel.", "find");
    log.add("The Pale charted. The ruins point at a signal.", "find");
    log.add("Scan contact: Farlight Beacon — beacon at bearing E.", "scan");
    log.add("Farlight Beacon's hymn carries a course — Haven's Echo, marked on the map.", "find");
    log.add("Surveying Farlight Beacon — hold the orbit ring.", "info");
    return true;
  }
  if (name === "complete") {
    for (const s of world.sites) {
      if (s.id !== "meridian-gate") s.found = true;
      s.hidden = false;
    }
    state.phase = "won";
    state.timeLeft = 96;
    log.timeLeft = state.timeLeft;
    ship.fuel = 41;
    state.salvage = 640;
    state.data = state.world.totalData;
    log.add("Haven's Echo charted. An earthlike world, untouched.", "find");
    log.add("ATLAS COMPLETE — every place in the Reach is charted.", "find");
    return true;
  }
  return false;
}

function placeShipNear(ship, site, fraction) {
  // Park the ship inside the site's orbit ring, off to one side, drifting
  // gently toward it so the frame shows motion, not a still life.
  const angle = Math.PI * 0.75;
  const dist = site.radius + 110 * fraction;
  ship.x = site.x + Math.cos(angle) * dist;
  ship.y = site.y + Math.sin(angle) * dist;
  ship.vx = -Math.cos(angle) * 26;
  ship.vy = -Math.sin(angle) * 26;
  ship.angle = Math.atan2(site.y - ship.y, site.x - ship.x);
}
