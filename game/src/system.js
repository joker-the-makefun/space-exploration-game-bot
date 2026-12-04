// The star system itself: one star, six planets on slow orbits, three sites worth
// reaching, an asteroid belt, and the home station. No drawing and no browser in
// here: createSystem builds the map from a seed, updateSystem advances the orbits,
// and bodyPosition answers where a body is right now. A planet's resources and
// flavour are fixed at creation, so a survey always finds what the map promised.
import { CARGO_LABEL, WORLD } from './config.js';
import { mulberry32, pick, range, rangeInt } from './random.js';

const PLANET_DEFS = [
  { name: 'Tessell', color: '#c98a4b', glow: '#e8b06a', radius: 46, flavor: 'Dune seas of glass sand; ferrite veins run under the ridges.' },
  { name: 'Bracken', color: '#7fae62', glow: '#a8d68a', radius: 52, flavor: 'Moss continents and shallow seas. Water ice caps the poles.' },
  { name: 'Mire', color: '#8a6fb0', glow: '#b394d6', radius: 40, flavor: 'A violet haze world. Helium-3 hangs in the high cloud decks.' },
  { name: 'Halcyon', color: '#5fa8c9', glow: '#8fd0ea', radius: 58, flavor: 'A blue marble with storm bands. Icebergs drift on a global ocean.' },
  { name: 'Rook', color: '#b0b6c4', glow: '#d4dae6', radius: 36, flavor: 'A cratered rock, cold and airless. Ferrite litters the surface.' },
  { name: 'Farwatch', color: '#d68a8a', glow: '#e8a8a8', radius: 44, flavor: 'The far red world. Old lava tubes hide xenocrystal seams.' },
];

const SITE_DEFS = [
  { id: 'vesper', name: 'Vesper Relay', kind: 'derelict', flavor: 'A silent relay station, dark since the first survey. Its vaults still hold xenocrystal.' },
  { id: 'hum', name: 'The Hum', kind: 'anomaly', flavor: 'A signal with no source, humming at 41 Hz. Something here is worth a fortune.' },
  { id: 'choir', name: 'Choir Stones', kind: 'ruins', flavor: 'Standing stones on a dead moon, arranged like an audience. Xenocrystal grows between them.' },
];

const RESOURCE_KINDS = ['helium', 'ferrite', 'ice', 'xeno'];

function makeResources(random, planet) {
  const kinds = [];
  while (kinds.length < 2) {
    const kind = pick(random, RESOURCE_KINDS);
    if (!kinds.includes(kind)) kinds.push(kind);
  }
  return kinds.map((kind) => ({
    kind,
    label: CARGO_LABEL[kind],
    amount: kind === 'xeno' ? rangeInt(random, 3, 6) : rangeInt(random, 10, 22),
    left: 0,
  })).map((resource) => ({ ...resource, left: resource.amount }));
}

export function createSystem(seed) {
  const random = mulberry32(seed);
  const star = { x: WORLD.width / 2, y: WORLD.height / 2, radius: 110 };
  const planets = PLANET_DEFS.map((def, index) => {
    const orbitR = 260 + index * 165 + range(random, -20, 20);
    const angle = range(random, 0, Math.PI * 2);
    const speed = (index % 2 === 0 ? 1 : -1) * range(random, 0.008, 0.02);
    return {
      id: `planet-${index}`,
      kind: 'planet',
      name: def.name,
      color: def.color,
      glow: def.glow,
      radius: def.radius,
      orbitR,
      angle,
      speed,
      ring: def.name === 'Halcyon',
      flavor: def.flavor,
      resources: makeResources(random, def),
      surveyed: false,
    };
  });
  const sites = SITE_DEFS.map((def, index) => {
    const angle = range(random, 0, Math.PI * 2);
    const orbitR = 300 + index * 420 + range(random, 0, 90);
    return {
      id: def.id,
      kind: def.kind,
      name: def.name,
      orbitR,
      angle,
      speed: (index % 2 === 0 ? 1 : -1) * range(random, 0.004, 0.01),
      radius: 26,
      flavor: def.flavor,
      resources: def.kind === 'anomaly'
        ? [{ kind: 'xeno', label: CARGO_LABEL.xeno, amount: 8, left: 8 }]
        : [{ kind: 'xeno', label: CARGO_LABEL.xeno, amount: 5, left: 5 },
           { kind: 'ferrite', label: CARGO_LABEL.ferrite, amount: 8, left: 8 }],
      surveyed: false,
    };
  });
  const belt = [];
  for (let index = 0; index < 260; index += 1) {
    const angle = random() * Math.PI * 2;
    const orbitR = 1010 + range(random, -55, 55);
    belt.push({
      x: star.x + Math.cos(angle) * orbitR,
      y: star.y + Math.sin(angle) * orbitR,
      size: range(random, 1.5, 4.5),
      shade: range(random, 0.25, 0.7),
    });
  }
  const stars = [];
  for (let index = 0; index < 320; index += 1) {
    stars.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      size: range(random, 0.6, 2.2),
      twinkle: range(random, 0, Math.PI * 2),
      layer: rangeInt(random, 0, 2),
    });
  }
  const home = { x: star.x + 560, y: star.y - 420, radius: 30 };
  return { seed, star, planets, sites, belt, stars, home };
}

/** Advance every orbit by dt seconds. Planets keep their own angles. */
export function updateSystem(system, dt) {
  for (const planet of system.planets) planet.angle += planet.speed * dt;
  for (const site of system.sites) site.angle += site.speed * dt;
}

/** Where a planet or site is right now, on its orbit around the star. */
export function bodyPosition(system, body) {
  return {
    x: system.star.x + Math.cos(body.angle) * body.orbitR,
    y: system.star.y + Math.sin(body.angle) * body.orbitR,
  };
}

/** Every body worth reaching, planets first, then sites. */
export function allBodies(system) {
  return [...system.planets, ...system.sites];
}

/** The nearest body within range of a point, or null. */
export function nearestBody(system, x, y, rangePx) {
  let best = null;
  let bestDistance = rangePx;
  for (const body of allBodies(system)) {
    const pos = bodyPosition(system, body);
    const distance = Math.hypot(pos.x - x, pos.y - y) - body.radius;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = { body, position: pos, distance };
    }
  }
  return best;
}
