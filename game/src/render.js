// Farlight Atlas v2 — light 3D rendering on a 2D canvas: a perspective
// chase camera (fixed north-up tilt), shaded spheres, rings, the station,
// the cache cube, the ship, and every ring the game needs to show.
import { CFG } from './config.js';

// Deterministic starfield so screenshots are stable between runs.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20261204);
const STARS = [];
for (let i = 0; i < 700; i++) {
  const ang = rand() * Math.PI * 2;
  const r = 2600 + rand() * 3600;
  STARS.push({
    x: Math.cos(ang) * r, y: -150 + rand() * 750, z: Math.sin(ang) * r,
    s: 0.6 + rand() * 1.8, tw: rand() * Math.PI * 2,
  });
}
const NEBULAE = [
  { x: -1800, y: 300, z: -2200, r: 900, c: '88,60,180' },
  { x: 2000, y: 260, z: -1600, r: 800, c: '30,90,140' },
  { x: -2400, y: 320, z: 900, r: 1000, c: '140,50,90' },
  { x: 1600, y: 280, z: 1800, r: 850, c: '40,110,90' },
  { x: 0, y: 350, z: -2800, r: 1100, c: '90,60,160' },
  { x: -600, y: 300, z: 2400, r: 750, c: '150,80,40' },
  { x: 2400, y: 300, z: 400, r: 700, c: '60,60,120' },
];

const FOV = (70 * Math.PI) / 180;

// The camera: fixed north-up tilt, smoothed follow, snaps on demand.
export function makeCamera() {
  return { tx: 0, tz: 170, zoom: 1, snapped: false, eye: null, f: null, r: null, u: null, focal: 0 };
}

function buildBasis(cam) {
  const z = cam.zoom || 1;
  const eye = { x: cam.tx, y: 175 * z, z: cam.tz + 240 * z };
  const look = { x: cam.tx, y: 0, z: cam.tz - 80 * z };
  let fx = look.x - eye.x, fy = look.y - eye.y, fz = look.z - eye.z;
  const fl = Math.hypot(fx, fy, fz);
  fx /= fl; fy /= fl; fz /= fl;
  // right = cross(f, worldUp) = (-fz, 0, fx); up = cross(right, f)
  let rx = -fz;
  let rz = fx;
  const rl = Math.hypot(rx, rz) || 1;
  rx /= rl;
  const r = { x: rx, y: 0, z: rz / rl };
  // up = cross(r, f)
  const u = {
    x: r.y * fz - r.z * fy,
    y: r.z * fx - r.x * fz,
    z: r.x * fy - r.y * fx,
  };
  cam.eye = eye;
  cam.f = { x: fx, y: fy, z: fz };
  cam.r = r;
  cam.u = u;
  cam.focal = (CFG.viewHeight / 2) / Math.tan(FOV / 2);
}

// Follow the ship; `snap` jumps the camera at once (first frame, demos).
export function updateCamera(cam, ship, dt, snap) {
  const k = snap ? 1 : 1 - Math.exp(-3.5 * dt);
  cam.tx += (ship.x - cam.tx) * k;
  cam.tz += (ship.z - cam.tz) * k;
  if (snap) cam.snapped = true;
  buildBasis(cam);
}

// Project a world point to screen space. Returns null behind the camera.
export function project(cam, x, y, z) {
  const dx = x - cam.eye.x, dy = y - cam.eye.y, dz = z - cam.eye.z;
  const cx = dx * cam.r.x + dy * cam.r.y + dz * cam.r.z;
  const cy = dx * cam.u.x + dy * cam.u.y + dz * cam.u.z;
  const cz = dx * cam.f.x + dy * cam.f.y + dz * cam.f.z;
  if (cz < 8) return null;
  const s = cam.focal / cz;
  return { x: CFG.viewWidth / 2 + cx * s, y: CFG.viewHeight / 2 - cy * s, s, z: cz };
}

// Invert a screen point onto the ground plane (y = 0).
export function screenToWorld(cam, sx, sy) {
  const dx = (sx - CFG.viewWidth / 2) / cam.focal;
  const dy = -(sy - CFG.viewHeight / 2) / cam.focal;
  let wx = cam.r.x * dx + cam.u.x * dy + cam.f.x;
  let wy = cam.r.y * dx + cam.u.y * dy + cam.f.y;
  let wz = cam.r.z * dx + cam.u.z * dy + cam.f.z;
  const len = Math.hypot(wx, wy, wz) || 1;
  wx /= len; wy /= len; wz /= len;
  if (wy >= -0.001) return null;
  const t = -cam.eye.y / wy;
  return { x: cam.eye.x + wx * t, z: cam.eye.z + wz * t };
}

// Stroke a ground-plane circle (projected point by point, so it stays a
// true circle in the world even under perspective).
function groundCircle(ctx, cam, cx, cz, radius, style, width, dash) {
  ctx.save();
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const p = project(cam, cx + Math.cos(a) * radius, 0, cz + Math.sin(a) * radius);
    if (!p) continue;
    if (!started) { ctx.moveTo(p.x, p.y); started = true; }
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

// A shaded sphere: lit from the top-left, a night terminator, atmosphere
// glow, and faint cloud bands. `t` is the running clock (clouds drift).
function drawWorld(ctx, cam, w, t) {
  const p = project(cam, w.x, 0, w.z);
  if (!p) return;
  const r = Math.max(2, w.radius * p.s);
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(p.x, p.y, r * 0.7, p.x, p.y, r * 1.45);
  glow.addColorStop(0, w.glow + '00');
  glow.addColorStop(0.75, w.glow + '22');
  glow.addColorStop(1, w.glow + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 1.45, 0, Math.PI * 2);
  ctx.fill();
  // Lit sphere.
  const lx = p.x - r * 0.35, ly = p.y - r * 0.35;
  const sphere = ctx.createRadialGradient(lx, ly, r * 0.1, p.x, p.y, r);
  sphere.addColorStop(0, shade(w.color, 1.25));
  sphere.addColorStop(0.55, w.color);
  sphere.addColorStop(1, shade(w.dark, 1));
  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Night terminator on the lower-right side.
  const night = ctx.createLinearGradient(p.x - r, p.y - r, p.x + r, p.y + r);
  night.addColorStop(0, 'rgba(0,0,10,0)');
  night.addColorStop(0.55, 'rgba(0,0,10,0)');
  night.addColorStop(1, 'rgba(0,0,12,0.55)');
  ctx.fillStyle = night;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Cloud bands.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = Math.max(1, r * 0.08);
  for (let i = 0; i < 3; i++) {
    const yy = p.y + (i - 1) * r * 0.45 + Math.sin(t * 0.3 + i * 2) * r * 0.05;
    ctx.beginPath();
    ctx.arc(p.x, yy, r * 0.95, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  ctx.restore();
  // Name label.
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(230,235,255,0.92)';
  ctx.fillText(w.name.toUpperCase(), p.x, p.y + r + 18);
  if (w.charted) {
    ctx.fillStyle = '#8fe6b0';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('CHARTED', p.x, p.y + r + 33);
  }
}

function drawRinged(ctx, cam, w, t, front) {
  // A ring around a world: back half before the sphere, front half after.
  const p = project(cam, w.x, 0, w.z);
  if (!p) return;
  const rr = w.radius * 1.7 * p.s;
  ctx.save();
  ctx.strokeStyle = 'rgba(210,230,245,0.55)';
  ctx.lineWidth = Math.max(1.5, rr * 0.045);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, rr, rr * 0.3, -0.25, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(210,230,245,0.9)';
  ctx.lineWidth = Math.max(1, rr * 0.02);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, rr, rr * 0.3, -0.25, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawGate(ctx, cam, t) {
  const p = project(cam, 0, 0, 0);
  if (!p) return;
  const r = Math.max(2, 46 * p.s);
  const pulse = 1 + Math.sin(t * 2.4) * 0.08;
  ctx.save();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = Math.max(1.5, r * 0.09);
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,217,77,0.5)';
  ctx.lineWidth = Math.max(1, r * 0.05);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + t * 0.15;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(a) * r * 0.35, p.y + Math.sin(a) * r * 0.35);
    ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
    ctx.stroke();
  }
  const core = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r * 0.4);
  core.addColorStop(0, '#fff6c8');
  core.addColorStop(1, 'rgba(255,217,77,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(230,235,255,0.92)';
  ctx.fillText('MERIDIAN GATE', p.x, p.y + r + 18);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('REFUEL', p.x, p.y + r + 33);
}

function drawCache(ctx, cam, t) {
  const p = project(cam, 950, 0, -450);
  if (!p) return;
  const s = Math.max(2, 34 * p.s);
  const bob = Math.sin(t * 1.6) * s * 0.12;
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const dx = (i & 1 ? 1 : -1) * s * 0.7;
    const dy = (i & 2 ? 1 : -1) * s * 0.7;
    const dz = (i & 4 ? 1 : -1) * s * 0.7;
    const q = project(cam, 950 + dx, 40 + dy + bob, -450 + dz);
    pts.push(q || { x: p.x, y: p.y - bob });
  }
  const face = (a, b, c, d, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(pts[a].x, pts[a].y);
    ctx.lineTo(pts[b].x, pts[b].y);
    ctx.lineTo(pts[c].x, pts[c].y);
    ctx.lineTo(pts[d].x, pts[d].y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,233,138,0.9)';
    ctx.lineWidth = 1;
    ctx.stroke();
  };
  face(4, 5, 7, 6, '#8a6d1f');
  face(2, 3, 7, 6, '#c9a227');
  face(1, 3, 7, 5, '#ffe98a');
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(230,235,255,0.92)';
  ctx.fillText('FUEL CACHE ALPHA', p.x, p.y + s * 1.4);
}

function drawMaw(ctx, cam, t) {
  const p = project(cam, 0, 0, -1100);
  if (!p) return;
  const r = Math.max(2, 92 * p.s);
  ctx.save();
  // Accretion glow.
  const glow = ctx.createRadialGradient(p.x, p.y, r * 0.4, p.x, p.y, r * 2.2);
  glow.addColorStop(0, 'rgba(180,90,255,0.28)');
  glow.addColorStop(0.6, 'rgba(255,120,60,0.16)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Accretion ring (back half).
  ctx.strokeStyle = 'rgba(255,150,70,0.85)';
  ctx.lineWidth = Math.max(2, r * 0.12);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r * 1.7, r * 0.5, -0.2, Math.PI, Math.PI * 2);
  ctx.stroke();
  // The black disc.
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,140,255,0.9)';
  ctx.lineWidth = Math.max(1, r * 0.04);
  ctx.stroke();
  // Accretion ring (front half).
  ctx.strokeStyle = 'rgba(255,190,110,0.95)';
  ctx.lineWidth = Math.max(2, r * 0.14);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r * 1.7, r * 0.5, -0.2, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8b4ff';
  ctx.fillText('THE MAW', p.x, p.y + r * 1.9 + 14);
}

function drawShip(ctx, cam, ship, t) {
  const p = project(cam, ship.x, 0, ship.z);
  if (!p) return;
  const s = Math.max(3, 30 * p.s);
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + s * 0.9, s * 0.9, s * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  // Low-fuel halo.
  if (ship.fuel < 25) {
    const halo = ctx.createRadialGradient(p.x, p.y, s * 0.4, p.x, p.y, s * 2.2);
    halo.addColorStop(0, 'rgba(255,80,60,0.4)');
    halo.addColorStop(1, 'rgba(255,80,60,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, p.y, s * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(p.x, p.y - s * 0.4);
  ctx.rotate(ship.heading);
  // Thrust flame.
  if (ship.thrusting) {
    const fl = s * (1.1 + Math.sin(t * 30) * 0.25);
    const grad = ctx.createLinearGradient(0, s * 0.5, 0, s * 0.5 + fl);
    grad.addColorStop(0, 'rgba(255,220,120,0.95)');
    grad.addColorStop(0.5, 'rgba(255,140,50,0.8)');
    grad.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-s * 0.32, s * 0.45);
    ctx.lineTo(0, s * 0.5 + fl);
    ctx.lineTo(s * 0.32, s * 0.45);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a shaded dart with a lit canopy.
  const hull = ctx.createLinearGradient(-s, 0, s, 0);
  hull.addColorStop(0, '#8fa8c8');
  hull.addColorStop(0.5, '#e8eef8');
  hull.addColorStop(1, '#5a7292');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 0.62, s * 0.62);
  ctx.lineTo(0, s * 0.3);
  ctx.lineTo(-s * 0.62, s * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,16,32,0.8)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#7be495';
  ctx.beginPath();
  ctx.arc(0, -s * 0.28, s * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Full frame. `view` carries the run state, the ship, the camera, the
// clock, the hovered place, the course target and transient effects.
export function renderFrame(ctx, view) {
  const { state, ship, cam, t } = view;
  const W = CFG.viewWidth, H = CFG.viewHeight;
  // Deep space.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#050914');
  bg.addColorStop(0.6, '#0a1024');
  bg.addColorStop(1, '#04060e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // Nebulae.
  for (const n of NEBULAE) {
    const p = project(cam, n.x, n.y, n.z);
    if (!p) continue;
    const r = Math.max(4, n.r * p.s);
    const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r);
    g.addColorStop(0, `rgba(${n.c},0.20)`);
    g.addColorStop(1, `rgba(${n.c},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stars.
  for (const st of STARS) {
    const p = project(cam, st.x, st.y, st.z);
    if (!p) continue;
    const a = 0.35 + 0.3 * Math.sin(t * 1.5 + st.tw);
    ctx.fillStyle = `rgba(235,240,255,${a.toFixed(2)})`;
    ctx.fillRect(p.x, p.y, st.s, st.s);
  }
  // The Maw first (it is the farthest thing north).
  drawMaw(ctx, cam, t);
  // Worlds, far to near.
  const worlds = [...state.worlds].filter((w) => w.revealed)
    .sort((a, b) => {
      const pa = project(cam, a.x, 0, a.z);
      const pb = project(cam, b.x, 0, b.z);
      return (pb ? pb.z : 0) - (pa ? pa.z : 0);
    });
  for (const w of worlds) {
    if (w.ringed) drawRinged(ctx, cam, w, t, false);
  }
  for (const w of worlds) drawWorld(ctx, cam, w, t);
  for (const w of worlds) {
    if (w.ringed) drawRinged(ctx, cam, w, t, true);
  }
  // Orbit rings for uncharted visible worlds (the survey band).
  for (const w of worlds) {
    if (w.charted) continue;
    groundCircle(ctx, cam, w.x, w.z, w.radius + CFG.surveyPad,
      'rgba(255,217,77,0.4)', 1.5, [8, 8]);
  }
  // The gate and the cache.
  drawGate(ctx, cam, t);
  if (state.cache.revealed && !state.cache.charted) drawCache(ctx, cam, t);
  // Survey progress ring around the world being surveyed.
  const target = view.surveyTarget;
  if (target && target.survey > 0 && target.survey < 1) {
    groundCircle(ctx, cam, target.x, target.z, target.radius + CFG.surveyPad,
      '#8fe6b0', 3, null);
    const p = project(cam, target.x, 0, target.z);
    if (p) {
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#8fe6b0';
      ctx.fillText(`SURVEYING ${Math.round(target.survey * 100)}%`, p.x, p.y + (target.radius * p.s) + 38);
    }
  }
  // Course line + waypoint marker.
  if (ship.course) {
    const a = project(cam, ship.x, 0, ship.z);
    const b = project(cam, ship.course.x, 0, ship.course.z);
    if (a && b) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,217,77,0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 9, 0, Math.PI * 2);
      ctx.stroke();
      // Name the waypoint only when it is open space: a world already
      // carries its own label, and a second one would print over it.
      if (!ship.course.place) {
        ctx.fillStyle = '#ffd94d';
        ctx.font = '700 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ship.course.label || 'COURSE', b.x, b.y - 14);
      }
      ctx.restore();
    }
  }
  // Range ring: how far this fuel reaches, on the main view.
  groundCircle(ctx, cam, ship.x, ship.z, ship.fuel * CFG.rangePerFuel,
    ship.fuel < 25 ? 'rgba(255,90,70,0.65)' : 'rgba(255,217,77,0.55)', 2, [10, 8]);
  // Scan pulse.
  if (state.scanPulse > 0) {
    const r = (1 - state.scanPulse) * CFG.scanRadius;
    groundCircle(ctx, cam, ship.x, ship.z, r,
      `rgba(120,180,255,${(state.scanPulse * 0.8).toFixed(2)})`, 2, null);
  }
  // Thrust particles.
  for (const pt of view.particles) {
    const p = project(cam, pt.x, 0, pt.z);
    if (!p) continue;
    ctx.fillStyle = `rgba(255,180,90,${pt.life.toFixed(2)})`;
    ctx.fillRect(p.x, p.y, 3, 3);
  }
  drawShip(ctx, cam, ship, t);
}
