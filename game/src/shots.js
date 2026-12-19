// Deterministic screenshot scenes (?shot=cover|landing|hangar|storm).
// Each composes a real game state — same world, flight model and
// renderer as play — frozen at the moment that shows the game best:
// the cover is mid-delivery with the full HUD lit, never a menu.

import { newPlaneState, bearingTo } from './flight.js';

export function applyShotScene(game, shot) {
  const { world, route } = game;
  if (shot === 'landing') return landingScene(game);
  if (shot === 'hangar') return hangarScene(game);
  if (shot === 'storm') return stormScene(game);
  return coverScene(game);
}

function markDone(route, count) {
  route.stops.forEach((stop, i) => {
    stop.done = i < count;
  });
  route.index = count;
  route.deliveries = count;
}

// Cover: banking toward the third stop's parcel ring, island and
// runway beyond it, combo running, two deliveries already ticked.
function coverScene(game) {
  const { route } = game;
  markDone(route, 2);
  const stop = route.stops[2];
  route.score = 48250;
  route.stamps = 6;
  route.combo = 2.5;
  route.comboTimer = 18;
  route.bestCombo = 2.5;
  route.message = 'Land at Lighthouse Rock — +3,000';
  route.messageTimer = 2.6;
  const approach = Math.atan2(stop.x - stop.island.x, stop.z - stop.island.z);
  const px = stop.x + Math.sin(approach) * 430;
  const pz = stop.z + Math.cos(approach) * 430;
  game.plane = newPlaneState({
    x: px, z: pz, alt: stop.alt + 14,
    heading: Math.atan2(stop.x - px, stop.z - pz),
    speed: 54, throttle: 0.78, fuel: 68, hull: 84,
  });
  game.plane.roll = 0.36;
  game.plane.pitch = 0.03;
  game.plane.verticalSpeed = 2.4;
  game.plane.distanceFlown = 18400;
  game.state = 'flying';
  game.time = 41.2;
}

// Final approach: gear and flaps down, glidepath chevrons over the
// threshold, town and lighthouse off the wing.
function landingScene(game) {
  const { route } = game;
  const index = route.stops.findIndex((s) => s.kind === 'landing');
  markDone(route, Math.max(0, index));
  const stop = route.stops[Math.max(0, index)];
  route.score = 31400;
  route.stamps = 5;
  route.combo = 2;
  route.comboTimer = 14;
  const runway = stop.island.runway;
  const fx = Math.sin(runway.heading);
  const fz = Math.cos(runway.heading);
  game.plane = newPlaneState({
    x: runway.x - fx * 640,
    z: runway.z - fz * 640,
    alt: runway.elevation + 76,
    heading: runway.heading,
    speed: 31, throttle: 0.34, fuel: 41, hull: 92, gearDown: true,
  });
  game.plane.flapsDown = true;
  game.plane.pitch = -0.07;
  game.plane.roll = -0.05;
  game.plane.verticalSpeed = -3.1;
  game.plane.distanceFlown = 12900;
  game.state = 'flying';
  game.time = 87.6;
}

// Between sorties: refuelled on the strip, stamps to spend, upgrade
// rows with levels and prices.
function hangarScene(game) {
  const { world, route } = game;
  markDone(route, 3);
  route.score = 52750;
  route.stamps = 9;
  route.upgrades = { engine: 1, tank: 1, hull: 0, magnet: 1 };
  route.landings = 2;
  const home = world.islands[0];
  const runway = home.runway;
  game.plane = newPlaneState({
    x: runway.x, z: runway.z, alt: runway.elevation + 2.2,
    heading: runway.heading, speed: 0, throttle: 0, fuel: 135, hull: 100, gearDown: true,
  });
  game.plane.onGround = true;
  game.plane.distanceFlown = 22100;
  game.hangarIsland = home.name;
  game.hangarIndex = 0;
  game.state = 'hangar';
  game.time = 132.4;
}

// The hazard shot: inside a storm cell's edge, rain and lightning,
// hull already chewed, the next ring glowing beyond the murk.
function stormScene(game) {
  const { world, route } = game;
  markDone(route, 1);
  const stop = route.stops[1];
  route.score = 19800;
  route.stamps = 4;
  route.combo = 1.5;
  route.comboTimer = 11;
  const storm = world.storms[0];
  const heading = Math.atan2(stop.x - storm.x, stop.z - storm.z);
  game.plane = newPlaneState({
    x: storm.x - Math.sin(heading) * storm.radius * 0.45,
    z: storm.z - Math.cos(heading) * storm.radius * 0.45,
    alt: 330, heading, speed: 49, throttle: 0.86, fuel: 34, hull: 57,
  });
  game.plane.roll = -0.3;
  game.plane.pitch = 0.05;
  game.plane.inStorm = true;
  game.plane.verticalSpeed = 1.8;
  game.plane.distanceFlown = 9700;
  game.state = 'flying';
  game.stormy = true;
  game.time = 63.85;
  void bearingTo;
}
