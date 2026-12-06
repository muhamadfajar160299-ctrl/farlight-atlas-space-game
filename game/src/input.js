// Farlight Atlas v2 — keyboard and mouse. WASD / arrows thrust, Space
// brakes, E scans, a click on the starfield sets a course. Hovering a
// world shows what the flight there would cost.
import { screenToWorld } from './render.js';
import { visiblePlaces, dist } from './world.js';

export function createInput() {
  return {
    keys: { w: false, a: false, s: false, d: false, brake: false },
    hover: null, // the world under the cursor, or null
  };
}

const KEYMAP = {
  KeyW: 'w', ArrowUp: 'w',
  KeyA: 'a', ArrowLeft: 'a',
  KeyS: 's', ArrowDown: 's',
  KeyD: 'd', ArrowRight: 'd',
  Space: 'brake',
};

// cb: { onCourse(worldPoint, place|null), onScan(), onAnyInput() }
export function bindInput(canvas, cam, state, ship, input, cb) {
  const toWorld = (e) => {
    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * 1280;
    const sy = ((e.clientY - rect.top) / rect.height) * 800;
    return { point: screenToWorld(cam, sx, sy), sx, sy };
  };
  const nearestPlace = (p) => {
    if (!p) return null;
    let best = null;
    let bestD = 130;
    for (const place of visiblePlaces(state)) {
      const d = dist(p.x, p.z, place.x, place.z);
      if (d < bestD) { best = place; bestD = d; }
    }
    return best;
  };

  window.addEventListener('keydown', (e) => {
    const k = KEYMAP[e.code];
    if (k) {
      input.keys[k] = true;
      e.preventDefault();
      cb.onAnyInput();
    } else if (e.code === 'KeyE') {
      cb.onScan();
      cb.onAnyInput();
    }
  });
  window.addEventListener('keyup', (e) => {
    const k = KEYMAP[e.code];
    if (k) input.keys[k] = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const { point } = toWorld(e);
    input.hover = nearestPlace(point);
  });
  canvas.addEventListener('mouseleave', () => { input.hover = null; });
  canvas.addEventListener('click', (e) => {
    const { point } = toWorld(e);
    if (!point) return;
    const place = nearestPlace(point);
    cb.onCourse(point, place);
    cb.onAnyInput();
  });
  // Touch: a tap sets a course like a click.
  canvas.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    const sx = ((t.clientX - rect.left) / rect.width) * 1280;
    const sy = ((t.clientY - rect.top) / rect.height) * 800;
    const point = screenToWorld(cam, sx, sy);
    if (point) cb.onCourse(point, nearestPlace(point));
    cb.onAnyInput();
    e.preventDefault();
  }, { passive: false });
}
