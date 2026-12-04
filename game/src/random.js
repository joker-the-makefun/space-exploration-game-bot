// A small seeded random source, so a system built from one seed always comes out
// the same: screenshots taken with ?seed=1 are reproducible, and a fresh game
// still gets a fresh map from the clock. mulberry32 is public-domain style
// arithmetic, written here from its definition, not copied from a library.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [min, max) from the given random source. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** An integer in [min, max] from the given random source. */
export function rangeInt(random, min, max) {
  return Math.floor(range(random, min, max + 1));
}

/** One element of an array, picked by the given random source. */
export function pick(random, array) {
  return array[Math.floor(random() * array.length)];
}

/** A stable seed from a short string, for naming-derived variation. */
export function hashSeed(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
