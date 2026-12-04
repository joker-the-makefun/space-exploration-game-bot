// Surveying, harvesting, docking and the discovery log: the game's memory of
// what was found. Nothing here draws or listens: scanBody, harvestBody and dock
// take the world as it is and return short lines the caller shows and logs.
import { CARGO_VALUE, SHIP } from './config.js';
import { bodyPosition, nearestBody } from './system.js';

export function createSurvey() {
  return {
    cargo: { helium: 0, ferrite: 0, ice: 0, xeno: 0 },
    credits: 0,
    sold: 0,
    discoveries: 0,
    scanned: 0,
    harvestAcc: 0,
    log: [],
  };
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

export function cargoValue(cargo) {
  return Object.entries(cargo).reduce((sum, [kind, amount]) => sum + amount * CARGO_VALUE[kind], 0);
}

export function cargoUnits(cargo) {
  return Object.values(cargo).reduce((sum, amount) => sum + amount, 0);
}

export function addLog(survey, elapsed, text) {
  survey.log.push({ time: formatClock(elapsed), text });
  if (survey.log.length > 40) survey.log.shift();
}

/** The body the ship can scan or harvest right now, with its live position. */
export function bodyInReach(system, ship, rangePx) {
  return nearestBody(system, ship.x, ship.y, rangePx);
}

/**
 * Scan the body in reach. The first scan of a body is a discovery: it counts,
 * reveals the body's resources and writes the log. Returns a line for the HUD,
 * or null when nothing is in reach.
 */
export function scanBody(system, ship, survey, elapsed) {
  const found = bodyInReach(system, ship, SHIP.scanRange);
  if (found === null) return null;
  const { body } = found;
  if (body.surveyed) {
    const yields = body.resources.map((r) => `${r.label} ${r.left}u`).join(', ');
    return `${body.name} already surveyed — ${yields} left.`;
  }
  body.surveyed = true;
  survey.discoveries += 1;
  survey.scanned += 1;
  const yields = body.resources.map((r) => `${r.label} ${r.amount}u`).join(', ');
  addLog(survey, elapsed, `${body.name}: ${body.flavor}`);
  addLog(survey, elapsed, `${body.name} yields ${yields}.`);
  return `Discovery! ${body.name} surveyed — ${yields}.`;
}

/**
 * Harvest from the nearest surveyed body in reach for dt seconds. Only surveyed
 * bodies give up cargo, and only while their veins last. Cargo is taken in
 * whole units, so the figures stay whole. Returns units taken.
 */
export function harvestBody(system, ship, survey, elapsed, dt) {
  const found = bodyInReach(system, ship, SHIP.harvestRange);
  if (found === null) return 0;
  const { body } = found;
  if (!body.surveyed) return 0;
  survey.harvestAcc += SHIP.harvestRate * dt;
  let want = Math.floor(survey.harvestAcc);
  if (want <= 0) return 0;
  let taken = 0;
  for (const resource of body.resources) {
    if (want <= 0) break;
    if (resource.left <= 0) continue;
    const take = Math.min(resource.left, want);
    resource.left -= take;
    survey.cargo[resource.kind] += take;
    taken += take;
    want -= take;
  }
  survey.harvestAcc -= taken;
  if (taken > 0 && Math.floor(elapsed * 2) !== Math.floor((elapsed - dt) * 2)) {
    addLog(survey, elapsed, `Harvested ${taken}u from ${body.name}.`);
  }
  return taken;
}

/** Dock at the home station: refuel to full and sell all cargo for credits. */
export function dock(system, ship, survey, elapsed) {
  const distance = Math.hypot(ship.x - system.home.x, ship.y - system.home.y);
  if (distance > SHIP.dockRange) return null;
  const value = cargoValue(survey.cargo);
  const units = cargoUnits(survey.cargo);
  ship.fuel = SHIP.fuelMax;
  ship.vx = 0;
  ship.vy = 0;
  survey.credits += value;
  survey.sold += value;
  survey.cargo = { helium: 0, ferrite: 0, ice: 0, xeno: 0 };
  if (units > 0) {
    addLog(survey, elapsed, `Docked at Lantern Station: sold ${units}u cargo for ${value} cr. Fuel refilled.`);
    return `Docked — sold cargo for ${value} credits, tanks full.`;
  }
  addLog(survey, elapsed, 'Docked at Lantern Station. Fuel refilled.');
  return 'Docked — tanks full.';
}

/** Is the ship close enough to the home station to dock? */
export function canDock(system, ship) {
  return Math.hypot(ship.x - system.home.x, ship.y - system.home.y) <= SHIP.dockRange;
}

/** The score at the end of a mission: discoveries, credits and cargo on board. */
export function missionScore(survey, complete) {
  const discoveryPoints = survey.discoveries * 100;
  const cargoPoints = cargoValue(survey.cargo);
  const timeBonus = complete ? 150 : 0;
  return {
    discoveryPoints,
    credits: survey.credits,
    cargoPoints,
    timeBonus,
    total: discoveryPoints + survey.credits + cargoPoints + timeBonus,
  };
}
