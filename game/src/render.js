// render.js — a small custom 3D engine on the 2D canvas: the Veridia Reach
// as a real volume of space. The game still lives on the flat chart
// (x, y in world.js), but the camera flies behind the Wren and looks
// forward, so planets are shaded spheres with a day/night terminator and
// an atmosphere, the ringed giant wears a tilted ring, the Maw has an
// accretion disc, and the ship is a solid skiff with a thrust flame.
// No libraries: a few hundred lines of projection math on canvas 2d.
// The HUD, the log and the minimap stay DOM, untouched.

import { WORLD_WIDTH, WORLD_HEIGHT, VIEW_WIDTH, VIEW_HEIGHT } from "./config.js";
import { makeRandom, range } from "./random.js";

// ---- projection constants -------------------------------------------------
const FOV_DEG = 70;
const FOCAL = (VIEW_HEIGHT / 2) / Math.tan((FOV_DEG / 2) * (Math.PI / 180));
const CX = VIEW_WIDTH / 2;
const CY = VIEW_HEIGHT / 2;

// The Wren flies this high above the chart plane; the chase camera sits
// behind her and looks ahead, so the ship reads in the lower frame and
// the world opens up in front of her.
const SHIP_ALT = 55;
const CAM_BACK = 235;
const CAM_UP = 145;
const CAM_AHEAD = 330;

// One sun for the whole Reach: from the north-west, high above the plane.
// Every sphere is shaded against it, so the day side and the night side
// always agree across the frame.
const SUN = norm3([-0.55, 0.8, -0.42]);

// ---- small 3D helpers -----------------------------------------------------
function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}
function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

// ---- camera ----------------------------------------------------------------
// A smoothed chase camera. The first frame snaps to the ideal pose (so a
// screenshot preset holds still); after that the camera eases after the
// ship, which is what makes a turn feel like flying instead of spinning.
let cam = null; // { px, py, pz, lx, ly, lz }

function cameraIdeal(ship) {
  const fx = Math.cos(ship.angle);
  const fz = Math.sin(ship.angle);
  return {
    px: ship.x - fx * CAM_BACK,
    py: SHIP_ALT + CAM_UP,
    pz: ship.y - fz * CAM_BACK,
    lx: ship.x + fx * CAM_AHEAD,
    ly: SHIP_ALT - 25,
    lz: ship.y + fz * CAM_AHEAD,
  };
}

function cameraUpdate(ship) {
  const ideal = cameraIdeal(ship);
  if (!cam) {
    cam = ideal;
    return cam;
  }
  const k = 0.14;
  cam.px += (ideal.px - cam.px) * k;
  cam.py += (ideal.py - cam.py) * k;
  cam.pz += (ideal.pz - cam.pz) * k;
  cam.lx += (ideal.lx - cam.lx) * k;
  cam.ly += (ideal.ly - cam.ly) * k;
  cam.lz += (ideal.lz - cam.lz) * k;
  return cam;
}

// The camera's ground position, for callers that still think in 2D.
export function cameraFor(ship) {
  const c = cam || cameraUpdate(ship);
  return { x: c.px, y: c.pz };
}

function viewBasis(c) {
  const f = norm3([c.lx - c.px, c.ly - c.py, c.lz - c.pz]);
  const r = norm3([-f[2], 0, f[0]]);
  const u = cross3(r, f);
  return { f, r, u };
}

// Project a 3D point to the screen. Returns null when behind the camera.
function project(p, basis, c) {
  const dx = p.x - c.px;
  const dy = p.y - c.py;
  const dz = p.z - c.pz;
  const cz = dx * basis.f[0] + dy * basis.f[1] + dz * basis.f[2];
  if (cz < 8) return null;
  const cx = dx * basis.r[0] + dy * basis.r[1] + dz * basis.r[2];
  const cy = dx * basis.u[0] + dy * basis.u[1] + dz * basis.u[2];
  const s = FOCAL / cz;
  return { x: CX + cx * s, y: CY - cy * s, z: cz, s };
}

// Turn a screen click into a point on the chart plane, so a mouse click
// still sets a course in 3D. Returns null when the click hits sky.
export function screenToWorld(px, py, ship) {
  const c = cam || cameraUpdate(ship);
  const basis = viewBasis(c);
  const nx = (px - CX) / FOCAL;
  const ny = (CY - py) / FOCAL;
  const dx = basis.r[0] * nx + basis.u[0] * ny + basis.f[0];
  const dy = basis.r[1] * nx + basis.u[1] * ny + basis.f[1];
  const dz = basis.r[2] * nx + basis.u[2] * ny + basis.f[2];
  if (dy >= -0.001) return null;
  const t = -c.py / dy;
  return { x: c.px + dx * t, y: c.pz + dz * t };
}

// ---- sky -------------------------------------------------------------------
// The starfield is real 3D scatter now: points through the whole volume,
// so the camera's motion gives true parallax instead of a painted sheet.
export function makeStarfield() {
  const rng = makeRandom(20261204);
  const stars = [];
  for (let i = 0; i < 800; i += 1) {
    stars.push({
      x: range(rng, -1500, WORLD_WIDTH + 1500),
      y: range(rng, -900, 1400),
      z: range(rng, -1500, WORLD_HEIGHT + 1500),
      r: range(rng, 0.7, 2.4),
      twinkle: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.18,
      hero: rng() < 0.03,
    });
  }
  // Nebula billboards: big soft clouds of colour hung high above the
  // plane, far enough that they wash the background instead of sitting
  // on it. Their hue is the frame's colour.
  const nebulae = [];
  const hues = [265, 200, 20, 340, 150, 285, 45];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({
      x: range(rng, 400, WORLD_WIDTH - 400),
      y: range(rng, 500, 1100),
      z: range(rng, 400, WORLD_HEIGHT - 400),
      r: range(rng, 500, 950),
      hue: hues[i % hues.length],
    });
  }
  return { stars, nebulae, time: 0 };
}

export function makeParticles() {
  return [];
}

// A thrust particle, spawned at the ship's tail while she burns. The
// particles live in 3D now: behind the ship, drifting down and out.
export function spawnThrust(particles, ship) {
  const fx = Math.cos(ship.angle);
  const fz = Math.sin(ship.angle);
  const backX = ship.x - fx * 20;
  const backZ = ship.y - fz * 20;
  particles.push({
    x: backX,
    y: SHIP_ALT - 2,
    z: backZ,
    vx: -fx * 90 + (Math.random() - 0.5) * 50,
    vy: (Math.random() - 0.5) * 24,
    vz: -fz * 90 + (Math.random() - 0.5) * 50,
    age: 0,
    maxAge: 0.5 + Math.random() * 0.3,
    size: 2 + Math.random() * 2.5,
  });
  if (particles.length > 220) particles.splice(0, particles.length - 220);
}

export function stepParticles(particles, dt) {
  for (const p of particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
  }
  return particles.filter((p) => p.age < p.maxAge);
}

// ---- the frame ---------------------------------------------------------------
export function render(ctx, starfield, world, ship, scan, particles, time) {
  starfield.time = time;
  const c = cameraUpdate(ship);
  const basis = viewBasis(c);

  drawSky(ctx, starfield, basis, c, time);

  // Sites far-to-near, so nearer worlds cover farther ones.
  const sites = world.sites
    .filter((s) => !s.hidden)
    .map((s) => ({ s, depth: siteDepth(s, c, basis) }))
    .filter((d) => d.depth > 0)
    .sort((a, b) => b.depth - a.depth);
  for (const { s } of sites) drawSite(ctx, s, scan, basis, c, time);

  drawScanRings(ctx, scan, basis, c);
  drawWaypoint(ctx, ship, basis, c);
  drawParticles(ctx, particles, basis, c);
  drawShip(ctx, ship, basis, c, time);
  drawSurveyLabel(ctx, ship, scan, basis, c);
  drawEdgeHint(ctx, c);
}

function siteDepth(s, c, basis) {
  const dx = s.x - c.px;
  const dy = 0 - c.py;
  const dz = s.y - c.pz;
  return dx * basis.f[0] + dy * basis.f[1] + dz * basis.f[2];
}

function drawSky(ctx, starfield, basis, c, time) {
  // A deep indigo wash, not flat black: the frame has colour even where
  // no star sits.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  bg.addColorStop(0, "#0b1030");
  bg.addColorStop(0.55, "#070b1d");
  bg.addColorStop(1, "#04060f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Nebulae first: farthest, softest, biggest.
  for (const n of starfield.nebulae) {
    const p = project({ x: n.x, y: n.y, z: n.z }, basis, c);
    if (!p) continue;
    const r = n.r * p.s;
    if (r < 20) continue;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    g.addColorStop(0, `hsla(${n.hue}, 75%, 48%, 0.2)`);
    g.addColorStop(0.6, `hsla(${n.hue}, 75%, 42%, 0.1)`);
    g.addColorStop(1, `hsla(${n.hue}, 75%, 42%, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  }

  // Stars, far-to-near, twinkling. A hero star gets a cross flare.
  const drawn = [];
  for (const s of starfield.stars) {
    const p = project({ x: s.x, y: s.y, z: s.z }, basis, c);
    if (!p) continue;
    drawn.push({ s, p });
  }
  drawn.sort((a, b) => b.p.z - a.p.z);
  for (const { s, p } of drawn) {
    const dim = Math.max(0.35, Math.min(1, 1400 / p.z));
    const alpha = (0.45 + 0.4 * Math.sin(time * 1.3 + s.twinkle)) * dim;
    const size = Math.max(0.6, Math.min(2.6, s.r * p.s * 0.55));
    ctx.fillStyle = s.warm ? `rgba(255, 214, 160, ${alpha})` : `rgba(214, 230, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
    ctx.fill();
    if (s.hero && size > 1.4) {
      ctx.strokeStyle = `rgba(226, 232, 240, ${alpha * 0.5})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x - size * 4, p.y);
      ctx.lineTo(p.x + size * 4, p.y);
      ctx.moveTo(p.x, p.y - size * 4);
      ctx.lineTo(p.x, p.y + size * 4);
      ctx.stroke();
    }
  }
}

// ---- circles on the chart plane ----------------------------------------------
// A circle that lives on the plane, sampled in 3D and split by depth
// against a reference point, so the far half can be drawn behind a world
// and the near half in front of it. Returns projected points or nulls.
function circleSplit(cx, cz, radius, tilt, a0, a1, n, basis, c, refDepth) {
  const back = [];
  const front = [];
  for (let i = 0; i <= n; i += 1) {
    const a = a0 + ((a1 - a0) * i) / n;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    const y = -z * Math.sin(tilt);
    const zz = z * Math.cos(tilt);
    const p = project({ x: cx + x, y, z: cz + zz }, basis, c);
    if (!p) continue;
    if (p.z > refDepth) back.push(p);
    else front.push(p);
  }
  return { back, front };
}

function tracePoints(ctx, pts) {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
}

// ---- sites ---------------------------------------------------------------------
function drawSite(ctx, s, scan, basis, c, time) {
  const centre = { x: s.x, y: 0, z: s.y };
  const pc = project(centre, basis, c);
  if (!pc) return;
  const depth = pc.z;
  const screenR = Math.max(1.5, s.radius * pc.s);

  // The survey orbit ring, split so the far half hides behind the world.
  // The near half (and the survey arc's near half) are drawn after the
  // world, below. arcFront carries the arc's near half across.
  let arcFront = null;
  if (s.id !== "meridian-gate") {
    const ring = circleSplit(s.x, s.y, s.radius + 110, 0, 0, Math.PI * 2, 72, basis, c, depth);
    ctx.strokeStyle = s.found ? "rgba(110, 231, 183, 0.4)" : "rgba(148, 163, 184, 0.35)";
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = 1.5;
    tracePoints(ctx, ring.back);
    ctx.stroke();
    ctx.setLineDash([]);
    // Survey progress rides the same ring, thicker and green; back half now.
    if (scan.surveyTarget === s && scan.surveyProgress > 0) {
      const frac = Math.min(1, scan.surveyProgress / 2.2);
      const arc = circleSplit(s.x, s.y, s.radius + 110, 0, -Math.PI / 2,
        -Math.PI / 2 + frac * Math.PI * 2, 48, basis, c, depth);
      ctx.strokeStyle = "rgba(110, 231, 183, 0.95)";
      ctx.lineWidth = 4;
      tracePoints(ctx, arc.back);
      ctx.stroke();
      arcFront = arc.front;
    }
  }

  if (s.kind === "anomaly" && s.id === "the-maw") {
    drawMaw(ctx, s, pc, screenR, basis, c, time);
  } else if (s.kind === "station" || s.kind === "beacon") {
    drawStation(ctx, s, pc, screenR, basis, c, time);
  } else if (s.kind === "cache") {
    drawCache(ctx, s, pc, screenR, basis, c, time);
  } else {
    drawPlanet(ctx, s, pc, screenR, basis, c, time);
  }

  // The orbit ring's near half belongs in front of the world, with the
  // survey arc's near half riding it.
  if (s.id !== "meridian-gate") {
    const ring = circleSplit(s.x, s.y, s.radius + 110, 0, 0, Math.PI * 2, 72, basis, c, depth);
    ctx.strokeStyle = s.found ? "rgba(110, 231, 183, 0.4)" : "rgba(148, 163, 184, 0.35)";
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = 1.5;
    tracePoints(ctx, ring.front);
    ctx.stroke();
    ctx.setLineDash([]);
    if (arcFront) {
      ctx.strokeStyle = "rgba(110, 231, 183, 0.95)";
      ctx.lineWidth = 4;
      tracePoints(ctx, arcFront);
      ctx.stroke();
    }
  }

  // Name label above the world, charted mark below it.
  if (screenR > 5) {
    ctx.font = "600 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(226, 232, 240, 0.92)";
    ctx.fillText(s.name, pc.x, pc.y - screenR - 14);
    if (s.found && s.kind !== "cache") {
      ctx.fillStyle = "rgba(110, 231, 183, 0.95)";
      ctx.font = "600 11px system-ui, sans-serif";
      ctx.fillText("CHARTED ✓", pc.x, pc.y + screenR + 18);
    }
  }
}

// A planet or moon: a shaded sphere with a day/night terminator, an
// atmosphere, drifting cloud bands, and a ring when it has one.
function drawPlanet(ctx, s, pc, screenR, basis, c, time) {
  // Atmosphere: a halo in the world's own colour.
  const halo = ctx.createRadialGradient(pc.x, pc.y, screenR * 0.7, pc.x, pc.y, screenR * 1.55);
  halo.addColorStop(0, hexA(s.color, 0.32));
  halo.addColorStop(0.6, hexA(s.color, 0.12));
  halo.addColorStop(1, hexA(s.color, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(pc.x, pc.y, screenR * 1.55, 0, Math.PI * 2);
  ctx.fill();

  // The ring's far half goes behind the sphere (Choir of Ice).
  if (s.id === "choir-of-ice") {
    drawRingBand(ctx, s, pc, 1.25, 1.75, -0.42, "191, 219, 254", basis, c, true);
  }

  // The sphere: a radial gradient whose bright point sits toward the sun.
  // The highlight is pulled partway in from the rim so it lands on the
  // disc instead of outside it.
  const hl = project(
    { x: s.x + SUN[0] * s.radius, y: SUN[1] * s.radius, z: s.y + SUN[2] * s.radius },
    basis, c,
  );
  const hx = hl ? pc.x + (hl.x - pc.x) * 0.45 : pc.x - screenR * 0.35;
  const hy = hl ? pc.y + (hl.y - pc.y) * 0.45 : pc.y - screenR * 0.35;
  const g = ctx.createRadialGradient(hx, hy, screenR * 0.1, pc.x, pc.y, screenR);
  g.addColorStop(0, lighten(s.color, 0.35));
  g.addColorStop(0.45, s.color);
  g.addColorStop(1, darken(s.color, 0.45));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(pc.x, pc.y, screenR, 0, Math.PI * 2);
  ctx.fill();

  // Cloud bands, clipped to the disc, drifting slowly.
  ctx.save();
  ctx.beginPath();
  ctx.arc(pc.x, pc.y, screenR, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = Math.max(2, screenR * 0.09);
  const bands = s.id === "choir-of-ice" ? 4 : 3;
  for (let i = -1; i < bands - 1; i += 1) {
    ctx.beginPath();
    ctx.arc(pc.x, pc.y + i * screenR * 0.5 + Math.sin(time * 0.3 + i) * 3,
      screenR * 0.92, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  // Cinderfall's lava cracks glow through the crust.
  if (s.id === "cinderfall") {
    ctx.strokeStyle = "rgba(251, 146, 60, 0.5)";
    ctx.lineWidth = Math.max(1.5, screenR * 0.04);
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(pc.x + Math.sin(time * 0.5 + i * 2) * 4, pc.y + (i - 1) * screenR * 0.4,
        screenR * 0.5, Math.PI * (0.1 + i * 0.2), Math.PI * (0.5 + i * 0.2));
      ctx.stroke();
    }
  }
  // The night side: darkness creeping in from the anti-sun side, kept
  // soft so the day side keeps its colour.
  const night = ctx.createRadialGradient(
    pc.x - (hx - pc.x) * 1.1, pc.y - (hy - pc.y) * 1.1, screenR * 0.15,
    pc.x, pc.y, screenR * 0.95,
  );
  night.addColorStop(0, "rgba(8, 16, 40, 0.72)");
  night.addColorStop(0.5, "rgba(8, 16, 40, 0.22)");
  night.addColorStop(1, "rgba(8, 16, 40, 0)");
  ctx.fillStyle = night;
  ctx.fillRect(pc.x - screenR, pc.y - screenR, screenR * 2, screenR * 2);
  ctx.restore();

  // The ring's near half comes over the sphere.
  if (s.id === "choir-of-ice") {
    drawRingBand(ctx, s, pc, 1.25, 1.75, -0.42, "191, 219, 254", basis, c, false);
  }

  // A thin bright rim on the sun side, so the sphere sits in the light.
  ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(pc.x, pc.y, screenR - 0.5, Math.PI * 0.6, Math.PI * 1.5);
  ctx.stroke();

  if (s.found) {
    ctx.strokeStyle = "rgba(110, 231, 183, 0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pc.x, pc.y, screenR + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// A tilted ring band around a world, drawn in two halves: back (before
// the sphere) or front (after it). front=false draws the far half.
function drawRingBand(ctx, s, pc, innerMul, outerMul, tilt, rgb, basis, c, back) {
  const mid = circleSplit(s.x, s.y, s.radius * ((innerMul + outerMul) / 2), tilt,
    0, Math.PI * 2, 72, basis, c, pc.z);
  const pts = back ? mid.back : mid.front;
  if (pts.length < 2) return;
  const width = Math.max(2, (s.radius * (outerMul - innerMul)) * pc.s * 0.45);
  ctx.strokeStyle = `rgba(${rgb}, ${back ? 0.32 : 0.5})`;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  tracePoints(ctx, pts);
  ctx.stroke();
  // A bright core line, so the ring reads as lit ice, not a flat ribbon.
  ctx.strokeStyle = `rgba(${rgb}, ${back ? 0.5 : 0.85})`;
  ctx.lineWidth = 2;
  tracePoints(ctx, pts);
  ctx.stroke();
}

// The Maw: a black event horizon drinking the light, wrapped in a
// glowing accretion disc.
function drawMaw(ctx, s, pc, screenR, basis, c, time) {
  const glow = ctx.createRadialGradient(pc.x, pc.y, 0, pc.x, pc.y, screenR * 2.2);
  glow.addColorStop(0, "rgba(139, 92, 246, 0.5)");
  glow.addColorStop(0.5, "rgba(139, 92, 246, 0.12)");
  glow.addColorStop(1, "rgba(139, 92, 246, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(pc.x, pc.y, screenR * 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Accretion disc, tilted and spinning slowly, back half first.
  const tilt = 0.35 + Math.sin(time * 0.4) * 0.05;
  drawRingBand(ctx, s, pc, 1.05, 1.7, tilt, "196, 141, 255", basis, c, true);
  drawRingBand(ctx, s, pc, 0.85, 1.05, tilt, "251, 146, 60", basis, c, true);

  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.arc(pc.x, pc.y, screenR * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(196, 181, 253, 0.9)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(pc.x, pc.y, screenR * 0.55, 0, Math.PI * 2);
  ctx.stroke();

  drawRingBand(ctx, s, pc, 1.05, 1.7, tilt, "196, 141, 255", basis, c, false);
  drawRingBand(ctx, s, pc, 0.85, 1.05, tilt, "251, 146, 60", basis, c, false);
}

// A built thing: a ring station with spokes and a lit core, floating
// above the plane.
function drawStation(ctx, s, pc, screenR, basis, c, time) {
  const alt = 26;
  const core = project({ x: s.x, y: alt, z: s.y }, basis, c);
  if (!core) return;
  const ringR = screenR * 0.85;
  const glow = ctx.createRadialGradient(core.x, core.y, 0, core.x, core.y, ringR * 1.8);
  glow.addColorStop(0, hexA(s.color, 0.25));
  glow.addColorStop(1, hexA(s.color, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(core.x, core.y, ringR * 1.8, 0, Math.PI * 2);
  ctx.fill();

  // The station ring, flat on the sky.
  const ring = circleSplit(s.x, s.y, s.radius * 0.8, 0, 0, Math.PI * 2, 48, basis, c, core.z);
  ctx.strokeStyle = s.color;
  ctx.lineWidth = 3;
  tracePoints(ctx, ring.back);
  ctx.stroke();
  tracePoints(ctx, ring.front);
  ctx.stroke();
  // Spokes, turning slowly.
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + time * 0.05;
    const p1 = project({
      x: s.x + Math.cos(a) * s.radius * 0.4,
      y: alt,
      z: s.y + Math.sin(a) * s.radius * 0.4,
    }, basis, c);
    const p2 = project({
      x: s.x + Math.cos(a) * s.radius * 0.8,
      y: alt,
      z: s.y + Math.sin(a) * s.radius * 0.8,
    }, basis, c);
    if (!p1 || !p2) continue;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  // The lit core, pulsing.
  const pulse = 0.6 + 0.4 * Math.sin(time * 2.2);
  ctx.fillStyle = s.color;
  ctx.globalAlpha = pulse;
  ctx.beginPath();
  ctx.arc(core.x, core.y, Math.max(2, screenR * 0.22), 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

// A fuel cache: a small amber crate, blinking, waiting to be found.
function drawCache(ctx, s, pc, screenR, basis, c, time) {
  const alt = 14;
  const half = 11;
  const corners = [];
  for (const [dx, dy, dz] of [
    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
  ]) {
    corners.push(project({
      x: s.x + dx * half,
      y: alt + dy * half,
      z: s.y + dz * half,
    }, basis, c));
  }
  if (corners.some((p) => !p)) return;
  const faces = [
    [0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4],
    [2, 3, 7, 6], [1, 2, 6, 5], [0, 3, 7, 4],
  ];
  const blink = 0.55 + 0.45 * Math.sin(time * 3);
  const faceList = faces.map((f) => ({
    f,
    depth: f.reduce((sum, i) => sum + corners[i].z, 0) / f.length,
  })).sort((a, b) => b.depth - a.depth);
  for (const { f } of faceList) {
    ctx.fillStyle = `rgba(245, 158, 11, ${0.5 * blink + 0.25})`;
    ctx.beginPath();
    ctx.moveTo(corners[f[0]].x, corners[f[0]].y);
    for (let i = 1; i < f.length; i += 1) ctx.lineTo(corners[f[i]].x, corners[f[i]].y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 247, 237, 0.9)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

// ---- scan, waypoint, particles, ship -----------------------------------------
function drawScanRings(ctx, scan, basis, c) {
  for (const p of scan.pings) {
    const t = p.age / p.maxAge;
    const radius = 40 + t * 950;
    const alpha = (1 - t) * 0.8;
    const pts = [];
    for (let i = 0; i <= 48; i += 1) {
      const a = (i / 48) * Math.PI * 2;
      const q = project({ x: p.x + Math.cos(a) * radius, y: 0, z: p.y + Math.sin(a) * radius }, basis, c);
      if (q) pts.push(q);
    }
    if (pts.length < 2) continue;
    ctx.strokeStyle = `rgba(125, 211, 252, ${alpha})`;
    ctx.lineWidth = 2.5;
    tracePoints(ctx, pts);
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = `rgba(125, 211, 252, ${alpha * 0.4})`;
    ctx.lineWidth = 8;
    tracePoints(ctx, pts);
    ctx.closePath();
    ctx.stroke();
  }
}

function drawWaypoint(ctx, ship, basis, c) {
  if (!ship.waypoint) return;
  const p = project({ x: ship.waypoint.x, y: 0, z: ship.waypoint.y }, basis, c);
  const top = project({ x: ship.waypoint.x, y: 160, z: ship.waypoint.y }, basis, c);
  if (!p) return;
  if (top) {
    ctx.strokeStyle = "rgba(251, 191, 36, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(top.x, top.y);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(251, 191, 36, 0.9)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(p.x - 16, p.y);
  ctx.lineTo(p.x + 16, p.y);
  ctx.moveTo(p.x, p.y - 16);
  ctx.lineTo(p.x, p.y + 16);
  ctx.stroke();
}

function drawParticles(ctx, particles, basis, c) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const p of particles) {
    const q = project({ x: p.x, y: p.y, z: p.z }, basis, c);
    if (!q) continue;
    const alpha = 1 - p.age / p.maxAge;
    ctx.fillStyle = `rgba(251, 146, 60, ${alpha})`;
    ctx.beginPath();
    ctx.arc(q.x, q.y, Math.max(0.5, p.size * q.s * 0.6 * alpha + 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// The Wren as a solid skiff: a dart of shaded triangles, a lit canopy,
// and a flame while she burns.
const SHIP_VERTS = [
  [0, 1, 30], // 0 nose
  [0, 7, 8], // 1 canopy
  [0, 4, -10], // 2 spine
  [0, 5, -22], // 3 tail top
  [-28, 0, -14], // 4 left wing tip
  [28, 0, -14], // 5 right wing tip
  [-10, 0, -24], // 6 left tail
  [10, 0, -24], // 7 right tail
  [0, -3, 2], // 8 belly
];
const SHIP_FACES = [
  [0, 1, 4], [0, 5, 1], // nose planes
  [1, 4, 2], [1, 2, 5], // mid hull
  [4, 2, 6], [5, 7, 2], // wings
  [2, 6, 3], [2, 3, 7], // tail fins
  [0, 8, 4], [0, 5, 8], // belly sides
  [8, 6, 4], [8, 5, 7], // underside
  [6, 3, 7], // tail cap
];
const SHIP_BASE = ["#dbe7f3", "#dbe7f3", "#c3d5e6", "#c3d5e6", "#9db8cc", "#9db8cc",
  "#8fa9c0", "#8fa9c0", "#b8cbdc", "#b8cbdc", "#7d99b0", "#7d99b0", "#5f7a92"];

function drawShip(ctx, ship, basis, c, time) {
  const sin = Math.sin(ship.angle);
  const cos = Math.cos(ship.angle);
  // Local (x, y, z) -> world: right (-sin, 0, cos), up (0,1,0),
  // forward (cos, 0, sin). Nose (+z) maps onto the heading.
  const toWorld = (v) => ({
    x: ship.x + v[0] * -sin + v[2] * cos,
    y: SHIP_ALT + v[1],
    z: ship.y + v[0] * cos + v[2] * sin,
  });
  const world = SHIP_VERTS.map(toWorld);
  const projected = world.map((p) => project(p, basis, c));
  if (projected.some((p) => !p)) return;
  const shipScreen = project({ x: ship.x, y: SHIP_ALT, z: ship.y }, basis, c);
  if (!shipScreen) return;

  // Thrust flame, flickering with time, drawn additive behind the tail.
  if (ship.thrusting) {
    const flick = 16 + Math.sin(time * 40) * 5 + Math.sin(time * 23) * 4;
    const tail = toWorld([0, 1, -24]);
    const tip = toWorld([0, 1, -24 - flick - 14]);
    const left = toWorld([-7, 1, -22]);
    const right = toWorld([7, 1, -22]);
    const pt = project(tip, basis, c);
    const pl = project(left, basis, c);
    const pr = project(right, basis, c);
    if (pt && pl && pr) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const g = ctx.createLinearGradient(pl.x, pl.y, pt.x, pt.y);
      g.addColorStop(0, "rgba(254, 240, 138, 0.95)");
      g.addColorStop(0.5, "rgba(251, 146, 60, 0.75)");
      g.addColorStop(1, "rgba(251, 146, 60, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(pl.x, pl.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.lineTo(pr.x, pr.y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Faces far-to-near, shaded by the sun.
  const faces = SHIP_FACES.map((f, i) => {
    const a = world[f[0]];
    const b = world[f[1]];
    const d = world[f[2]];
    const n = norm3(cross3(
      [b.x - a.x, b.y - a.y, b.z - a.z],
      [d.x - a.x, d.y - a.y, d.z - a.z],
    ));
    const shade = 0.5 + 0.5 * Math.max(0, dot3(n, SUN));
    const depth = (projected[f[0]].z + projected[f[1]].z + projected[f[2]].z) / 3;
    return { f, i, shade, depth };
  }).sort((a, b) => b.depth - a.depth);
  for (const { f, i, shade } of faces) {
    ctx.fillStyle = shadeHex(SHIP_BASE[i], shade);
    ctx.strokeStyle = "rgba(14, 165, 233, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(projected[f[0]].x, projected[f[0]].y);
    ctx.lineTo(projected[f[1]].x, projected[f[1]].y);
    ctx.lineTo(projected[f[2]].x, projected[f[2]].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // The canopy: a lit cyan dot on the nose.
  const canopy = projected[1];
  ctx.fillStyle = "#38bdf8";
  ctx.beginPath();
  ctx.arc(canopy.x, canopy.y, Math.max(2, 3.4 * canopy.s), 0, Math.PI * 2);
  ctx.fill();

  // Low-fuel warning halo, so a dry tank is visible before it is felt.
  if (ship.fuel < 20) {
    const pulse = 0.25 + 0.2 * Math.sin(time * 5);
    ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(shipScreen.x, shipScreen.y, 30, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// The survey readout, floating over the world being surveyed.
function drawSurveyLabel(ctx, ship, scan, basis, c) {
  if (!scan.surveyTarget) return;
  const t = scan.surveyTarget;
  const p = project({ x: t.x, y: 0, z: t.y }, basis, c);
  if (!p) return;
  const screenR = Math.max(1.5, t.radius * p.s);
  const progress = Math.min(1, scan.surveyProgress / 2.2);
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(110, 231, 183, 0.95)";
  ctx.fillText(`SURVEYING ${t.name.toUpperCase()} ${Math.floor(progress * 100)}%`,
    p.x, p.y - screenR - 34);
}

// A soft hint at the world's edge when the camera is pinned to it.
function drawEdgeHint(ctx, c) {
  if (c.px <= 0 || c.pz <= 0 || c.px >= WORLD_WIDTH || c.pz >= WORLD_HEIGHT) {
    ctx.fillStyle = "rgba(148, 163, 184, 0.55)";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("— EDGE OF THE CHARTED REACH —", VIEW_WIDTH / 2, 76);
  }
}

// Hex colour helpers: lighten toward white, darken toward black, scale a
// colour by a shade factor, and turn a hex into an rgba string.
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
function shadeHex(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * factor);
  const g = Math.round(((n >> 8) & 255) * factor);
  const b = Math.round((n & 255) * factor);
  const to = (v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}
function hexA(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
