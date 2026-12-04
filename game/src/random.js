// random.js — a tiny seeded random generator so the starfield and the
// drifting dust look the same on every load. Gameplay sites are placed by
// hand in world.js; this file only feeds cosmetic scatter.

// mulberry32: small, fast, deterministic for a 32-bit seed.
export function makeRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A value in [min, max) from a generator.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// Pick one entry of an array with a generator.
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
