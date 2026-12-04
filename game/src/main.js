// main.js — the game loop and the state machine: title, playing, won and
// lost. It owns the clock, the salvage and data totals, the HUD text and
// the wiring between input, physics, scan and render. Nothing drawn here:
// rendering lives in render.js, the chart in minimap.js.

import { MISSION_SECONDS, VIEW_WIDTH, VIEW_HEIGHT, SURVEY_SECONDS } from "./config.js";
import { buildWorld, unchartedSites } from "./world.js";
import { makeShip, stepShip, shipSpeed } from "./ship.js";
import { makeScanState, fireScan, stepScan, applyDiscovery } from "./scan.js";
import { makeLog, recentLog, formatClock } from "./log.js";
import { makeAudio, playScan, playDiscovery, playWarning, playClick, toggleMute } from "./audio.js";
import { makeInput, attachInput, readKeys } from "./input.js";
import { makeStarfield, makeParticles, spawnThrust, stepParticles, render, screenToWorld } from "./render.js";
import { drawMinimap } from "./minimap.js";
import { applyShotPreset } from "./demo.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const miniCanvas = document.getElementById("minimap");
const miniCtx = miniCanvas.getContext("2d");

const state = {
  phase: "title", // title | playing | won | lost
  world: buildWorld(),
  ship: null,
  scan: makeScanState(),
  log: makeLog(),
  audio: makeAudio(),
  input: makeInput(),
  starfield: makeStarfield(),
  particles: makeParticles(),
  timeLeft: MISSION_SECONDS,
  salvage: 0,
  data: 0,
  time: 0,
  demoShot: null,
  endReason: "",
};

state.ship = makeShip(420, 620);
state.log.timeLeft = MISSION_SECONDS;

attachInput(state.input, canvas, (px, py) => {
  // A click is a ray into the 3D scene: it meets the chart plane at the
  // course point, or nowhere when the player clicks sky.
  const scale = canvas.width / canvas.getBoundingClientRect().width;
  return screenToWorld(px * scale, py * scale, state.ship);
});

function startGame() {
  state.phase = "playing";
  state.timeLeft = MISSION_SECONDS;
  state.salvage = 0;
  state.data = 0;
  state.world = buildWorld();
  state.ship = makeShip(420, 620);
  state.scan = makeScanState();
  state.log = makeLog();
  state.log.timeLeft = MISSION_SECONDS;
  state.log.add("Wren away from Meridian Gate. The Reach is yours — chart it before the sol ends.", "info");
  state.log.add("Tip: hold a planet's orbit ring to survey it. Press E to scan for hidden caches.", "info");
  showScreen(null);
  playClick(state.audio);
}

function endGame(won, reason) {
  state.phase = won ? "won" : "lost";
  state.endReason = reason;
  showScreen(state.phase);
}

function showScreen(which) {
  for (const id of ["title-screen", "won-screen", "lost-screen"]) {
    document.getElementById(id).classList.toggle("hidden", id !== `${which}-screen`);
  }
  if (which === "won") {
    document.getElementById("won-stats").textContent =
      `Survey ${surveyPercent()}% — ${state.data} data — ${state.salvage} salvage — ${formatClock(state.timeLeft)} to spare.`;
  }
  if (which === "lost") {
    document.getElementById("lost-reason").textContent = state.endReason;
    document.getElementById("lost-stats").textContent =
      `Survey ${surveyPercent()}% — ${state.data} data — ${state.salvage} salvage.`;
  }
}

function surveyPercent() {
  return Math.min(100, Math.round((state.data / state.world.totalData) * 100));
}

function updateHud() {
  const fuel = state.ship.fuel;
  document.getElementById("fuel-fill").style.width = `${fuel}%`;
  document.getElementById("fuel-fill").className = fuel < 20 ? "fill low" : "fill";
  document.getElementById("fuel-text").textContent = `${Math.floor(fuel)} / 100`;
  document.getElementById("time-text").textContent = formatClock(state.timeLeft);
  document.getElementById("time-text").className = state.timeLeft < 60 ? "danger" : "";
  document.getElementById("salvage-text").textContent = `${state.salvage} ⬡`;
  document.getElementById("data-text").textContent = `${state.data} / ${state.world.totalData}`;
  document.getElementById("survey-text").textContent = `${surveyPercent()}%`;
  document.getElementById("speed-text").textContent = `${Math.round(shipSpeed(state.ship))} u/s`;
  const scanBtn = document.getElementById("scan-btn");
  scanBtn.disabled = state.scan.cooldown > 0 || state.phase !== "playing";
  scanBtn.textContent = state.scan.cooldown > 0
    ? `SCAN … ${state.scan.cooldown.toFixed(1)}s`
    : "SCAN  [E]";
  const target = state.scan.surveyTarget;
  document.getElementById("survey-line").textContent = target
    ? `Surveying ${target.name} — ${Math.floor((state.scan.surveyProgress / SURVEY_SECONDS) * 100)}%`
    : "Fly inside a planet's dashed orbit ring to survey it.";
  const logEl = document.getElementById("log");
  const lines = recentLog(state.log, 7);
  logEl.innerHTML = lines.map((e) =>
    `<div class="log-line ${e.kind}"><span class="stamp">${e.stamp}</span> ${escapeHtml(e.text)}</div>`).join("");
}

function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function tick(dt) {
  state.time += dt;
  if (state.phase === "playing" && !state.demoShot) {
    state.timeLeft -= dt;
    state.log.timeLeft = state.timeLeft;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      endGame(false, "The sol ran out. Meridian Gate recalls the Wren — the Reach keeps its uncharted places.");
    }
  }

  if (state.phase === "playing") {
    const keys = readKeys(state.input);
    if (state.input.scanPressed) {
      const result = fireScan(state.scan, state.ship, state.world, state.log);
      if (result) playScan(state.audio);
      state.input.scanPressed = false;
    }
    if (state.input.clickPoint) {
      state.ship.waypoint = state.input.clickPoint;
      state.input.clickPoint = null;
      playClick(state.audio);
    }
    if (!state.demoShot) {
      stepShip(state.ship, keys, dt);
      if (state.ship.thrusting) spawnThrust(state.particles, state.ship);
      const events = stepScan(state.scan, state.ship, state.world, dt, state.log);
      for (const ev of events) {
        if (ev.type === "discovered") {
          const line = applyDiscovery(state.world, ev.site, state);
          state.log.add(line, "find");
          playDiscovery(state.audio);
          if (ev.site.id === "havens-echo") {
            endGame(true, "");
          }
        } else if (ev.type === "maw-warning") {
          playWarning(state.audio);
        }
      }
      if (state.ship.fuel <= 0 && shipSpeed(state.ship) < 8) {
        endGame(false, "Out of fuel, adrift between the stars. A rescue tug is on its way — the atlas waits.");
      }
    } else {
      // A screenshot preset holds its frame: keep the scan ring visible.
      for (const p of state.scan.pings) p.age = Math.min(p.age, 0.55);
    }
  }

  state.particles = stepParticles(state.particles, dt);
  render(ctx, state.starfield, state.world, state.ship, state.scan, state.particles, state.time);
  drawMinimap(miniCtx, state.world, state.ship, miniCanvas.width, miniCanvas.height);
  updateHud();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tick(dt);
  requestAnimationFrame(frame);
}

// Buttons and keys that work on every screen.
document.getElementById("launch-btn").addEventListener("click", startGame);
document.getElementById("scan-btn").addEventListener("click", () => {
  if (state.phase !== "playing") return;
  const result = fireScan(state.scan, state.ship, state.world, state.log);
  if (result) playScan(state.audio);
});
document.getElementById("mute-btn").addEventListener("click", (e) => {
  const muted = toggleMute(state.audio);
  e.currentTarget.textContent = muted ? "SOUND: OFF" : "SOUND: ON";
});
for (const id of ["again-btn", "retry-btn"]) {
  document.getElementById(id).addEventListener("click", startGame);
}
window.addEventListener("keydown", (e) => {
  if (e.code === "Enter" && state.phase === "title") startGame();
  if (e.code === "KeyR" && (state.phase === "won" || state.phase === "lost")) startGame();
});

// A screenshot preset (?shot=peak etc.) sets up a real game state and
// freezes the clock so the frame holds still for the shot.
const params = new URLSearchParams(window.location.search);
const shot = params.get("shot");
if (shot) {
  state.demoShot = shot;
  applyShotPreset(state, shot);
  state.log.timeLeft = state.timeLeft;
  // The title screen is visible in the raw HTML: a preset that starts
  // mid-game must hide it (or show the end screen) itself.
  if (state.phase === "playing") showScreen(null);
  if (state.phase === "won") showScreen("won");
  if (state.phase === "lost") showScreen("lost");
}

updateHud();
requestAnimationFrame(frame);
