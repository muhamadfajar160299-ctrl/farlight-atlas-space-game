// render.js — everything drawn on the canvas: the starfield, the planets
// and their rings, the Wren with her thrust flame and drift trail, the
// scan rings, the survey progress, and the waypoint marker. No DOM here:
// the HUD lives in index.html and main.js updates it.

import { WORLD_WIDTH, WORLD_HEIGHT, VIEW_WIDTH, VIEW_HEIGHT } from "./config.js";
import { makeRandom, range } from "./random.js";

// Build the cosmetic starfield once: three parallax layers of stars plus
// a few drifting dust motes, all from a fixed seed.
export function makeStarfield() {
  const rng = makeRandom(20261204);
  const layers = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const stars = [];
    const count = [260, 170, 90][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: range(rng, 0, WORLD_WIDTH),
        y: range(rng, 0, WORLD_HEIGHT),
        r: range(rng, 0.6, 1.6 + layer * 0.7),
        twinkle: range(rng, 0, Math.PI * 2),
        warm: rng() < 0.18,
      });
    }
    layers.push({ depth: [0.25, 0.5, 0.85][layer], stars });
  }
  const nebulae = [];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({
      x: range(rng, 300, WORLD_WIDTH - 300),
      y: range(rng, 300, WORLD_HEIGHT - 300),
      r: range(rng, 260, 520),
      hue: [265, 200, 20, 340, 150][i % 5],
    });
  }
  return { layers, nebulae, time: 0 };
}

export function makeParticles() {
  return [];
}

// A thrust particle, spawned at the ship's tail while she burns.
export function spawnThrust(particles, ship) {
  const backX = ship.x - Math.cos(ship.angle) * 16;
  const backY = ship.y - Math.sin(ship.angle) * 16;
  particles.push({
    x: backX, y: backY,
    vx: -Math.cos(ship.angle) * 90 + (Math.random() - 0.5) * 40,
    vy: -Math.sin(ship.angle) * 90 + (Math.random() - 0.5) * 40,
    age: 0, maxAge: 0.5 + Math.random() * 0.3,
    size: 2 + Math.random() * 2.5,
  });
  if (particles.length > 220) particles.splice(0, particles.length - 220);
}

export function stepParticles(particles, dt) {
  for (const p of particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  return particles.filter((p) => p.age < p.maxAge);
}

// Camera: the ship stays centred unless the world edge would show void.
export function cameraFor(ship) {
  const cx = Math.max(VIEW_WIDTH / 2, Math.min(WORLD_WIDTH - VIEW_WIDTH / 2, ship.x));
  const cy = Math.max(VIEW_HEIGHT / 2, Math.min(WORLD_HEIGHT - VIEW_HEIGHT / 2, ship.y));
  return { x: cx - VIEW_WIDTH / 2, y: cy - VIEW_HEIGHT / 2 };
}

export function render(ctx, starfield, world, ship, scan, particles, time) {
  starfield.time = time;
  const cam = cameraFor(ship);
  ctx.fillStyle = "#05070f";
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  drawNebulae(ctx, starfield, cam);
  drawStars(ctx, starfield, cam, time);
  drawSites(ctx, world, cam, time);
  drawScanRings(ctx, scan, cam);
  drawWaypoint(ctx, ship, cam);
  drawParticles(ctx, particles, cam);
  drawShip(ctx, ship, cam, time);
  drawSurveyArc(ctx, ship, scan, cam);
  drawEdgeHint(ctx, cam);
}

function drawNebulae(ctx, starfield, cam) {
  for (const n of starfield.nebulae) {
    const sx = n.x - cam.x;
    const sy = n.y - cam.y;
    if (sx < -n.r || sx > VIEW_WIDTH + n.r || sy < -n.r || sy > VIEW_HEIGHT + n.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, `hsla(${n.hue}, 70%, 45%, 0.10)`);
    g.addColorStop(1, `hsla(${n.hue}, 70%, 45%, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
  }
}

function drawStars(ctx, starfield, cam, time) {
  // Parallax: each layer scrolls at its own depth, wrapping across the
  // screen, so the starfield feels deep instead of painted on.
  for (const layer of starfield.layers) {
    for (const s of layer.stars) {
      const px = wrap(s.x - cam.x * layer.depth, VIEW_WIDTH + 8) - 4;
      const py = wrap(s.y - cam.y * layer.depth, VIEW_HEIGHT + 8) - 4;
      const alpha = 0.45 + 0.4 * Math.sin(time * 1.3 + s.twinkle);
      ctx.fillStyle = s.warm ? `rgba(255, 214, 160, ${alpha})` : `rgba(214, 230, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function wrap(v, size) {
  return ((v % size) + size) % size;
}

function drawSites(ctx, world, cam, time) {
  for (const s of world.sites) {
    if (s.hidden) continue;
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (sx < -220 || sx > VIEW_WIDTH + 220 || sy < -220 || sy > VIEW_HEIGHT + 220) continue;
    drawSite(ctx, s, sx, sy, time);
  }
}

function drawSite(ctx, s, sx, sy, time) {
  // Orbit ring: the survey zone, dashed so it reads as a boundary.
  if (s.id !== "meridian-gate") {
    ctx.strokeStyle = s.found ? "rgba(110, 231, 183, 0.35)" : "rgba(148, 163, 184, 0.30)";
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, s.radius + 110, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (s.kind === "anomaly" && s.id === "the-maw") {
    // The Maw: a black disc with a hungry accretion ring.
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, s.radius * 1.8);
    g.addColorStop(0, "rgba(139, 92, 246, 0.55)");
    g.addColorStop(0.6, "rgba(139, 92, 246, 0.12)");
    g.addColorStop(1, "rgba(139, 92, 246, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, s.radius * 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#000000";
    ctx.beginPath();
    ctx.arc(sx, sy, s.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#c4b5fd";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sx, sy, s.radius * 1.15, s.radius * 0.34, 0.35 + Math.sin(time * 0.4) * 0.05, 0, Math.PI * 2);
    ctx.stroke();
  } else if (s.kind === "station" || s.kind === "beacon") {
    // A built thing: a ring with spokes and a lit core.
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, s.radius * 0.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + time * 0.05;
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * s.radius * 0.4, sy + Math.sin(a) * s.radius * 0.4);
      ctx.lineTo(sx + Math.cos(a) * s.radius * 0.8, sy + Math.sin(a) * s.radius * 0.8);
      ctx.stroke();
    }
    const pulse = 0.6 + 0.4 * Math.sin(time * 2.2);
    ctx.fillStyle = s.color;
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.arc(sx, sy, s.radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (s.kind === "cache") {
    // A small drum, blinking, waiting to be found.
    const blink = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.fillStyle = s.color;
    ctx.globalAlpha = 0.6 + 0.4 * blink;
    ctx.fillRect(sx - 8, sy - 8, 16, 16);
    ctx.strokeStyle = "#fff7ed";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx - 8, sy - 8, 16, 16);
    ctx.globalAlpha = 1;
  } else {
    // A planet or moon: a shaded disc with bands and a crescent of light.
    const g = ctx.createRadialGradient(
      sx - s.radius * 0.35, sy - s.radius * 0.35, s.radius * 0.1,
      sx, sy, s.radius,
    );
    g.addColorStop(0, lighten(s.color, 0.45));
    g.addColorStop(0.55, s.color);
    g.addColorStop(1, darken(s.color, 0.55));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, s.radius, 0, Math.PI * 2);
    ctx.fill();
    // Surface bands, drifting slowly, so the world feels alive.
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, s.radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 5;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.arc(sx, sy + i * s.radius * 0.55 + Math.sin(time * 0.3 + i) * 3,
        s.radius * 0.9, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    ctx.restore();
    // Ringed giants wear their rings.
    if (s.id === "choir-of-ice") {
      ctx.strokeStyle = "rgba(191, 219, 254, 0.55)";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(sx, sy, s.radius * 1.7, s.radius * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (s.found) {
      ctx.strokeStyle = "rgba(110, 231, 183, 0.8)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, s.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Name label, always legible against the dark.
  ctx.font = "600 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(226, 232, 240, 0.92)";
  ctx.fillText(s.name, sx, sy + s.radius + 24);
  if (s.found && s.kind !== "cache") {
    ctx.fillStyle = "rgba(110, 231, 183, 0.95)";
    ctx.font = "600 11px system-ui, sans-serif";
    ctx.fillText("CHARTED ✓", sx, sy + s.radius + 40);
  }
}

function drawScanRings(ctx, scan, cam) {
  for (const p of scan.pings) {
    const t = p.age / p.maxAge;
    const radius = 40 + t * 950;
    const alpha = (1 - t) * 0.8;
    ctx.strokeStyle = `rgba(125, 211, 252, ${alpha})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(125, 211, 252, ${alpha * 0.4})`;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, radius * 0.92, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawWaypoint(ctx, ship, cam) {
  if (!ship.waypoint) return;
  const wx = ship.waypoint.x - cam.x;
  const wy = ship.waypoint.y - cam.y;
  ctx.strokeStyle = "rgba(251, 191, 36, 0.9)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(wx, wy, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(wx - 16, wy);
  ctx.lineTo(wx + 16, wy);
  ctx.moveTo(wx, wy - 16);
  ctx.lineTo(wx, wy + 16);
  ctx.stroke();
}

function drawParticles(ctx, particles, cam) {
  for (const p of particles) {
    const alpha = 1 - p.age / p.maxAge;
    ctx.fillStyle = `rgba(251, 146, 60, ${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.size * alpha + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShip(ctx, ship, cam, time) {
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Thrust flame, flickering while she burns.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 4 + Math.random() * 4;
    const g = ctx.createLinearGradient(0, 10, 0, 10 + flick + 12);
    g.addColorStop(0, "rgba(254, 240, 138, 0.95)");
    g.addColorStop(0.5, "rgba(251, 146, 60, 0.8)");
    g.addColorStop(1, "rgba(251, 146, 60, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(0, 10 + flick + 12);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
  }
  // The Wren: a dart silhouette with swept wings, pale against the dark.
  ctx.fillStyle = "#e2e8f0";
  ctx.strokeStyle = "#0ea5e9";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(11, 10);
  ctx.lineTo(4, 6);
  ctx.lineTo(0, 10);
  ctx.lineTo(-4, 6);
  ctx.lineTo(-11, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#0ea5e9";
  ctx.beginPath();
  ctx.arc(0, -4, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Low-fuel warning halo, so a dry tank is visible before it is felt.
  if (ship.fuel < 20) {
    const pulse = 0.25 + 0.2 * Math.sin(time * 5);
    ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 24, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawSurveyArc(ctx, ship, scan, cam) {
  if (!scan.surveyTarget) return;
  const t = scan.surveyTarget;
  const sx = t.x - cam.x;
  const sy = t.y - cam.y;
  const progress = scan.surveyProgress / 2.2;
  ctx.strokeStyle = "rgba(110, 231, 183, 0.9)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(sx, sy, t.radius + 24, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
  ctx.stroke();
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(110, 231, 183, 0.95)";
  ctx.fillText(`SURVEYING ${t.name.toUpperCase()} ${Math.floor(progress * 100)}%`,
    sx, sy - t.radius - 34);
}

// A soft hint at the world's edge when the camera is pinned to it,
// drawn under the top bar where no control sits.
function drawEdgeHint(ctx, cam) {
  if (cam.x <= 0 || cam.y <= 0 || cam.x >= WORLD_WIDTH - VIEW_WIDTH || cam.y >= WORLD_HEIGHT - VIEW_HEIGHT) {
    ctx.fillStyle = "rgba(148, 163, 184, 0.55)";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("— EDGE OF THE CHARTED REACH —", VIEW_WIDTH / 2, 76);
  }
}

// Hex colour helpers: lighten toward white, darken toward black.
function lighten(hex, amount) {
  return shade(hex, amount);
}
function darken(hex, amount) {
  return shade(hex, -amount);
}
function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (amount >= 0) {
    r += (255 - r) * amount;
    g += (255 - g) * amount;
    b += (255 - b) * amount;
  } else {
    r *= 1 + amount;
    g *= 1 + amount;
    b *= 1 + amount;
  }
  const to = (v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}
