// ship.js — the survey skiff Wren: thrust, drift and braking. Physics is
// deliberately simple and visible: thrust accelerates, drag never fully
// stops you, so every burn is a decision and every coast is free.

import { SHIP, WORLD_WIDTH, WORLD_HEIGHT } from "./config.js";

export function makeShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    // Facing angle in radians, for the drawn silhouette.
    angle: -Math.PI / 2,
    fuel: SHIP.startFuel,
    // True while any thrust key is held this frame (for the flame).
    thrusting: false,
    // Waypoint set by a mouse click; the autopilot burns gently toward it.
    waypoint: null,
  };
}

// One physics step. keys is {up, down, left, right, brake}.
// Returns the fuel burned this step, so the caller can log a dry tank.
export function stepShip(ship, keys, dt) {
  let ax = 0;
  let ay = 0;
  if (keys.up) ay -= 1;
  if (keys.down) ay += 1;
  if (keys.left) ax -= 1;
  if (keys.right) ax += 1;

  // A mouse waypoint steers on its own, so the player can plot a route
  // and watch the drift do the work. The autopilot also brakes: it used
  // to arrive at full speed and blow straight through the orbit ring it
  // was meant to survey, so a waypoint only counts as reached once the
  // skiff has actually slowed down on top of it.
  let autoBrake = false;
  if (ship.waypoint && ax === 0 && ay === 0) {
    const dx = ship.waypoint.x - ship.x;
    const dy = ship.waypoint.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (dist < 30 && speed < 40) {
      ship.waypoint = null;
    } else if (dist > 1) {
      // Approach speed limit: the closer the waypoint, the slower the
      // skiff is allowed to be. Faster than that, brake instead of
      // thrusting, so it arrives and holds still instead of overshooting.
      const targetSpeed = Math.min(SHIP.maxSpeed, dist);
      if (speed > targetSpeed) {
        autoBrake = true;
      } else {
        ax = dx / dist;
        ay = dy / dist;
      }
    } else {
      autoBrake = true;
    }
  }

  const mag = Math.hypot(ax, ay);
  ship.thrusting = false;
  let burned = 0;
  if (mag > 0 && ship.fuel > 0) {
    ax /= mag;
    ay /= mag;
    ship.vx += ax * SHIP.thrust * dt;
    ship.vy += ay * SHIP.thrust * dt;
    ship.angle = Math.atan2(ay, ax);
    ship.thrusting = true;
    burned = SHIP.thrustFuelPerSecond * dt;
    ship.fuel = Math.max(0, ship.fuel - burned);
  }

  if ((keys.brake || autoBrake) && ship.fuel > 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 5) {
      const cut = Math.min(speed, 320 * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
      burned += SHIP.brakeFuel * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.brakeFuel * dt);
    }
  }

  // Drag: exponential decay, so drift fades slowly and stays visible.
  const dragFactor = Math.exp(-SHIP.drag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The Reach has an edge: bounce softly instead of letting the ship out.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_WIDTH - 40) { ship.x = WORLD_WIDTH - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_HEIGHT - 40) { ship.y = WORLD_HEIGHT - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

  return burned;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
