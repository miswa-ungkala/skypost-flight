// The archipelago: seeded islands on a heightfield sea, each with a
// name, most with a runway strip and a little town, plus the traffic
// that makes the sky feel flown in — balloons, bird flocks, storm
// cells and one rival mail plane circling its home island.

import { WORLD } from './config.js';
import { makeRng, rngRange, rngInt, clamp, lerp, TAU } from './random.js';

const ISLAND_NAMES = [
  'Coral Cay', 'Palmrest', 'Gullwing Isle', 'Turtle Bay', 'Brinehaven',
  'Kite Reef', 'Mango Strand', 'Lighthouse Rock', 'Driftwood Isle',
  'Pearl Shoal', 'Windward Cay', 'Seabell Isle', 'Foamcrest', 'Anana Isle',
  'Harborlight', 'Saltmarsh Cay', 'Juniper Isle', 'Coconut Row',
];

export function buildWorld(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const islands = [];

  // Home island first, near the origin, gentle and runway-ready.
  islands.push(makeIsland(rng, 0, 0, 620, 46, 'Harborlight', true));
  let guard = 0;
  while (islands.length < WORLD.islandCount && guard++ < 400) {
    const angle = rng() * TAU;
    const dist = rngRange(rng, 1100, WORLD.worldRadius - 700);
    const x = Math.sin(angle) * dist;
    const z = Math.cos(angle) * dist;
    const radius = rngRange(rng, 340, 860);
    const clear = islands.every((other) => {
      const dx = other.x - x;
      const dz = other.z - z;
      return Math.hypot(dx, dz) > other.radius + radius + 420;
    });
    if (!clear) continue;
    const name = ISLAND_NAMES[islands.length % ISLAND_NAMES.length];
    islands.push(makeIsland(rng, x, z, radius, rngRange(rng, 34, 150), name, rng() < 0.82));
  }

  const world = {
    seed,
    islands,
    runways: islands.filter((i) => i.runway).map((i) => i.runway),
    clouds: scatterClouds(rng),
    balloons: scatterBalloons(rng, islands),
    flocks: scatterFlocks(rng),
    storms: scatterStorms(rng, islands),
    lighthouse: placeLighthouse(rng, islands),
    rival: { island: islands[1] || islands[0], phase: rng() * TAU, altitude: 210, radius: 520 },
    wind: { fromDegrees: rngInt(rng, 0, 359), speed: rngRange(rng, 3, 9) },
  };
  world.heightAt = (x, z) => heightAt(world, x, z);
  return world;
}

function makeIsland(rng, x, z, radius, peak, name, hasRunway) {
  const island = {
    x, z, radius, peak, name,
    seedPhase: rng() * TAU,
    townAngle: rng() * TAU,
    houses: [],
    trees: [],
    runway: null,
  };
  if (hasRunway) {
    const heading = rng() * TAU;
    island.runway = {
      island,
      x, z,
      heading,
      length: 460,
      width: 34,
      elevation: Math.max(6, peak * 0.45),
    };
  }
  const houseCount = rngInt(rng, 7, 15);
  for (let i = 0; i < houseCount; i++) {
    const a = island.townAngle + rngRange(rng, -0.55, 0.55);
    const d = radius * rngRange(rng, 0.34, 0.62);
    island.houses.push({
      x: x + Math.sin(a) * d,
      z: z + Math.cos(a) * d,
      w: rngRange(rng, 16, 30),
      h: rngRange(rng, 12, 26),
      hue: rng(),
      roof: rng(),
    });
  }
  const treeCount = rngInt(rng, 26, 60);
  for (let i = 0; i < treeCount; i++) {
    const a = rng() * TAU;
    const d = radius * Math.sqrt(rng()) * 0.86;
    island.trees.push({
      x: x + Math.sin(a) * d,
      z: z + Math.cos(a) * d,
      h: rngRange(rng, 14, 30),
      lean: rngRange(rng, -0.16, 0.16),
    });
  }
  return island;
}

// Terrain height in metres. Islands are smooth domes with a wobbled
// shoreline; runway pads are flattened toward their elevation so a
// landing strip sits on ground you can actually touch.
export function heightAt(world, x, z) {
  let h = 0;
  for (const island of world.islands) {
    const dx = x - island.x;
    const dz = z - island.z;
    const dist = Math.hypot(dx, dz);
    if (dist > island.radius * 1.25) continue;
    const wobble = 1 + 0.14 * Math.sin(Math.atan2(dx, dz) * 3 + island.seedPhase);
    const t = clamp(1 - dist / (island.radius * wobble), 0, 1);
    const dome = island.peak * Math.pow(t, 1.55);
    const detail = 5.5 * Math.sin(x * 0.011 + island.seedPhase) * Math.cos(z * 0.013);
    h = Math.max(h, dome + detail * t);
    if (island.runway) {
      const r = island.runway;
      const along = dx * Math.sin(r.heading) + dz * Math.cos(r.heading);
      const across = dx * Math.cos(r.heading) - dz * Math.sin(r.heading);
      // Flat exactly on the strip, easing back to the dome beyond it.
      const beyond = Math.max(
        Math.abs(along) - r.length / 2,
        (Math.abs(across) - r.width * 2.4) * 1.6,
      );
      const padT = clamp(1 - Math.max(beyond, 0) / 300, 0, 1);
      if (padT > 0) h = lerp(h, r.elevation, Math.pow(padT, 0.8));
    }
  }
  return h;
}

function scatterClouds(rng) {
  const clouds = [];
  for (let i = 0; i < WORLD.cloudCount; i++) {
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * WORLD.worldRadius;
    clouds.push({
      x: Math.sin(a) * d,
      z: Math.cos(a) * d,
      alt: rngRange(rng, 330, 620),
      size: rngRange(rng, 130, 340),
      puffs: rngInt(rng, 4, 7),
      phase: rng() * TAU,
    });
  }
  return clouds;
}

function scatterBalloons(rng, islands) {
  const balloons = [];
  for (let i = 0; i < WORLD.balloonCount; i++) {
    const island = islands[rngInt(rng, 0, islands.length - 1)];
    balloons.push({
      x: island.x + rngRange(rng, -700, 700),
      z: island.z + rngRange(rng, -700, 700),
      alt: rngRange(rng, 190, 360),
      hue: rng(),
      phase: rng() * TAU,
      drift: rngRange(rng, 1.5, 3.5),
    });
  }
  return balloons;
}

function scatterFlocks(rng) {
  const flocks = [];
  for (let i = 0; i < WORLD.birdFlocks; i++) {
    const a = rng() * TAU;
    const d = rngRange(rng, 600, 3400);
    flocks.push({
      x: Math.sin(a) * d,
      z: Math.cos(a) * d,
      alt: rngRange(rng, 120, 300),
      heading: rng() * TAU,
      count: rngInt(rng, 5, 9),
      phase: rng() * TAU,
    });
  }
  return flocks;
}

// Storm cells: dark, tall, and best flown around. Inside one the air
// shoves the plane and rain eats the hull a little at a time.
function scatterStorms(rng, islands) {
  const storms = [];
  for (let i = 0; i < 4; i++) {
    const island = islands[rngInt(rng, 1, islands.length - 1)];
    storms.push({
      x: island.x + rngRange(rng, -900, 900),
      z: island.z + rngRange(rng, -900, 900),
      radius: rngRange(rng, 420, 640),
      top: rngRange(rng, 520, 720),
      phase: rng() * TAU,
    });
  }
  return storms;
}

function placeLighthouse(rng, islands) {
  const island = islands.reduce((best, i) => (i.peak > best.peak ? i : best), islands[0]);
  return {
    island,
    x: island.x + island.radius * 0.42,
    z: island.z + island.radius * 0.3,
    height: 64,
    phase: rng() * TAU,
  };
}

// Is this point over a runway strip, and how well lined up is it?
// Judgement uses the flattened pad around the painted strip — a
// gentle arrival a few metres long or wide in a crosswind is still
// a landing, not a crash. Returns null off-pad.
export function runwayAt(world, x, z) {
  for (const r of world.runways) {
    const dx = x - r.x;
    const dz = z - r.z;
    const along = dx * Math.sin(r.heading) + dz * Math.cos(r.heading);
    const across = dx * Math.cos(r.heading) - dz * Math.sin(r.heading);
    if (Math.abs(along) <= r.length / 2 + 70 && Math.abs(across) <= r.width * 1.15) {
      return { runway: r, along, across };
    }
  }
  return null;
}

export function stormAt(world, x, z, alt) {
  for (const s of world.storms) {
    if (alt > s.top) continue;
    if (Math.hypot(x - s.x, z - s.z) < s.radius) return s;
  }
  return null;
}
