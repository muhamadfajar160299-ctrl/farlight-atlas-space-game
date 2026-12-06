// Farlight Atlas v2 — the survey skiff Wren: thrust, drift, autopilot and
// brakes. Movement lives on the x/z plane; the ship's heading follows its
// velocity so the camera and the model agree.
import { CFG } from './config.js';

export function createShip() {
  return {
    x: 0, z: 170,          // start just south of Meridian Gate
    vx: 0, vz: 0,
    heading: Math.PI,      // facing north (-z)
    fuel: CFG.fuelMax,
    course: null,          // { x, z, label } or null
    braking: false,
    thrusting: false,
    thrustDir: 0,          // heading of the current thrust, for the flame
  };
}

// One physics step. `keys` holds the held thrust keys (w/a/s/d or arrows)
// as unit vectors already resolved to world directions. `dt` in seconds.
// Returns the fuel spent this step.
export function stepShip(ship, keys, dt) {
  let spent = 0;
  let ax = 0;
  let az = 0;
  const hasFuel = ship.fuel > 0;

  // Manual thrust: WASD / arrows push in world directions (W = north).
  if (keys.w) { az -= 1; }
  if (keys.s) { az += 1; }
  if (keys.a) { ax -= 1; }
  if (keys.d) { ax += 1; }
  const manual = (ax !== 0 || az !== 0) && hasFuel;

  if (manual) {
    // A fresh manual input cancels the autopilot's course.
    ship.course = null;
    const len = Math.hypot(ax, az);
    ax /= len;
    az /= len;
    ship.vx += ax * CFG.thrustAccel * dt;
    ship.vz += az * CFG.thrustAccel * dt;
    ship.thrusting = true;
    ship.thrustDir = Math.atan2(ax, -az);
    spent += CFG.thrustCost * dt;
  } else if (ship.course && hasFuel) {
    // Autopilot: fly at the target, braking on approach so the ship
    // actually stops at the waypoint instead of sailing through it.
    const dx = ship.course.x - ship.x;
    const dz = ship.course.z - ship.z;
    const d = Math.hypot(dx, dz);
    const speed = Math.hypot(ship.vx, ship.vz);
    const want = Math.min(CFG.maxSpeed, d * 0.9 + 30);
    if (d < 30 && speed < 40) {
      // Arrived: clear the waypoint and let the ship settle.
      ship.course = null;
      ship.vx *= Math.max(0, 1 - 6 * dt);
      ship.vz *= Math.max(0, 1 - 6 * dt);
      ship.thrusting = false;
    } else if (speed > want) {
      // Too fast for the distance left: brake, at the same cost as Space.
      brake(ship, dt);
      spent += CFG.brakeCost * dt;
      ship.thrusting = false;
    } else if (d > 1) {
      ship.vx += (dx / d) * CFG.thrustAccel * dt;
      ship.vz += (dz / d) * CFG.thrustAccel * dt;
      ship.thrusting = true;
      ship.thrustDir = Math.atan2(dx, -dz);
      spent += CFG.thrustCost * dt;
    } else {
      ship.thrusting = false;
    }
  } else {
    ship.thrusting = false;
  }

  // Space bar: hard brake.
  if (keys.brake) {
    brake(ship, dt);
    spent += CFG.brakeCost * dt;
  }

  // Gentle drift decay so the ship never slides forever.
  const damp = Math.exp(-0.1 * dt);
  ship.vx *= damp;
  ship.vz *= damp;

  // Top speed clamp.
  const speed = Math.hypot(ship.vx, ship.vz);
  if (speed > CFG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CFG.maxSpeed;
    ship.vz = (ship.vz / speed) * CFG.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.z += ship.vz * dt;

  // Heading follows motion; a still ship keeps its last heading.
  if (speed > 8) ship.heading = Math.atan2(ship.vx, -ship.vz);

  ship.braking = keys.brake || (ship.course !== null && speed > 0 && !ship.thrusting);
  return spent;
}

// Strong deceleration along the velocity, without reversing the ship.
export function brake(ship, dt) {
  const speed = Math.hypot(ship.vx, ship.vz);
  if (speed < 1) return;
  const cut = Math.min(speed, 320 * dt);
  ship.vx -= (ship.vx / speed) * cut;
  ship.vz -= (ship.vz / speed) * cut;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vz);
}

// How far this fuel reaches, in world units. The gold ring shows it.
export function rangeRadius(fuel) {
  return fuel * CFG.rangePerFuel;
}

// Fuel a straight flight of `distance` units would take, roughly.
export function fuelFor(distance) {
  return distance / CFG.rangePerFuel;
}
