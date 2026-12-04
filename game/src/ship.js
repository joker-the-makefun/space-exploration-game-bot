// The survey skiff: Newtonian thrust, a little drag, and an autopilot that flies
// to a clicked body or waypoint and brakes itself. No drawing here: stepShip
// advances the physics one fixed step and reports what the ship did, so the
// caller can play sounds and spend fuel without the ship knowing about screens.
import { SHIP } from './config.js';
import { bodyPosition } from './system.js';

export function createShip(home) {
  return {
    x: home.x + 70,
    y: home.y + 40,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    thrusting: false,
    autopilot: null,
  };
}

/**
 * One fixed step. `thrust` is {x, y} from the keys, already normalised, or null.
 * Returns true while the engine burns, which is when fuel is spent.
 */
export function stepShip(ship, thrust, dt) {
  let ax = 0;
  let ay = 0;
  if (ship.autopilot !== null) {
    if (ship.autopilot.body !== null) {
      const pos = bodyPosition(ship.autopilot.system, ship.autopilot.body);
      ship.autopilot.x = pos.x;
      ship.autopilot.y = pos.y;
    }
    const dx = ship.autopilot.x - ship.x;
    const dy = ship.autopilot.y - ship.y;
    const distance = Math.hypot(dx, dy);
    const arrive = ship.autopilot.arrive ?? 70;
    if (distance < arrive && ship.autopilot.body === null) {
      ship.autopilot = null;
    } else {
      const speed = Math.hypot(ship.vx, ship.vy);
      const want = Math.min(SHIP.maxSpeed, distance * 1.4);
      const tx = (dx / distance) * want;
      const ty = (dy / distance) * want;
      ax = (tx - ship.vx) * 2.2;
      ay = (ty - ship.vy) * 2.2;
      const magnitude = Math.hypot(ax, ay);
      if (magnitude > SHIP.thrust) {
        ax = (ax / magnitude) * SHIP.thrust;
        ay = (ay / magnitude) * SHIP.thrust;
      }
      if (speed > 4) ship.angle = Math.atan2(ship.vy, ship.vx);
    }
  } else if (thrust !== null) {
    ax = thrust.x * SHIP.thrust;
    ay = thrust.y * SHIP.thrust;
    ship.angle = Math.atan2(thrust.y, thrust.x);
  }
  const burning = (ax !== 0 || ay !== 0) && ship.fuel > 0;
  if (burning) {
    ship.vx += ax * dt;
    ship.vy += ay * dt;
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.thrusting = burning;
  return burning;
}

/** Point the autopilot at a world position; it clears itself on arrival. */
export function setAutopilot(ship, x, y, arrive) {
  ship.autopilot = { x, y, arrive: arrive ?? 70, body: null };
}

/** Point the autopilot at a moving body; it tracks the body until arrival. */
export function setAutopilotBody(ship, system, body, arrive) {
  ship.autopilot = { x: 0, y: 0, arrive: arrive ?? 70, body, system };
}

/** Stop the autopilot, for example when the pilot grabs the stick. */
export function clearAutopilot(ship) {
  ship.autopilot = null;
}
