// The mail route: a checklist of deliveries with three different
// goals — thread a parcel ring, land on a strip, or make a low pass
// over the lighthouse — chained by a combo clock that rewards
// throttle and turn discipline between stops.

import { SCORE, UPGRADES } from './config.js';
import { makeRng, rngPick, clamp } from './random.js';
import { bearingTo } from './flight.js';

export function newRoute(world, seed) {
  const rng = makeRng(seed * 104729 + 7);
  const stops = [];
  const away = world.islands.filter((i) => Math.hypot(i.x, i.z) > 500);
  const shuffled = [...away].sort(() => rng() - 0.5);
  const kinds = ['ring', 'landing', 'ring', 'lowpass', 'ring', 'landing'];
  for (let i = 0; i < kinds.length; i++) {
    const island = shuffled[i % shuffled.length];
    stops.push(makeStop(rng, kinds[i], island, world));
  }
  return {
    stops,
    index: 0,
    score: 0,
    stamps: 0,
    combo: 1,
    comboTimer: 0,
    deliveries: 0,
    landings: 0,
    bestCombo: 1,
    upgrades: { engine: 0, tank: 0, hull: 0, magnet: 0 },
    message: '',
    messageTimer: 0,
  };
}

function makeStop(rng, kind, island, world) {
  if (kind === 'landing' && island.runway) {
    return {
      kind,
      island,
      x: island.runway.x,
      z: island.runway.z,
      alt: island.runway.elevation,
      label: `Land at ${island.name}`,
      done: false,
    };
  }
  if (kind === 'lowpass') {
    const lh = world.lighthouse;
    return {
      kind,
      island: lh.island,
      x: lh.x,
      z: lh.z,
      alt: lh.height + 26,
      label: `Low pass over ${lh.island.name} lighthouse`,
      done: false,
    };
  }
  const angle = rng() * Math.PI * 2;
  return {
    kind: 'ring',
    island,
    x: island.x + Math.sin(angle) * island.radius * 0.55,
    z: island.z + Math.cos(angle) * island.radius * 0.55,
    alt: Math.max(120, island.peak + 95),
    radius: 46,
    label: `Deliver to ${island.name}`,
    done: false,
  };
}

export function currentStop(route) {
  return route.stops[route.index] || null;
}

// Called every frame while flying. Awards score and stamps, advances
// the checklist, and returns an event string when a stop completes.
export function stepMissions(route, plane, mods, dt) {
  route.comboTimer = Math.max(0, route.comboTimer - dt);
  if (route.comboTimer === 0) route.combo = 1;
  route.messageTimer = Math.max(0, route.messageTimer - dt);

  const stop = currentStop(route);
  if (!stop || plane.onGround) return null;
  const { distance } = bearingTo(plane, stop.x, stop.z);
  const altGap = Math.abs(plane.alt - stop.alt);

  let complete = false;
  if (stop.kind === 'ring') {
    const catchRadius = stop.radius * (1 + 0.3 * mods.magnet);
    complete = distance < catchRadius && altGap < catchRadius;
  } else if (stop.kind === 'lowpass') {
    complete = distance < 130 && plane.alt < stop.alt + 55 && plane.alt > stop.alt - 70;
  }
  if (!complete) return null;
  return award(route, stop, stop.kind === 'ring' ? SCORE.ringDelivery : SCORE.lowPass);
}

// Landing stops complete on touchdown, judged by flight.js; a smooth
// arrival pays its bonus on top.
export function completeLandingStop(route, plane, smooth) {
  const stop = currentStop(route);
  route.landings += 1;
  if (!stop || stop.kind !== 'landing') return null;
  const near = Math.hypot(plane.x - stop.x, plane.z - stop.z) < 420;
  if (!near) return null;
  return award(route, stop, SCORE.runwayLanding + (smooth ? SCORE.smoothLandingBonus : 0));
}

function award(route, stop, base) {
  stop.done = true;
  route.index += 1;
  route.deliveries += 1;
  const points = Math.round(base * route.combo);
  route.score += points;
  route.stamps += 2;
  route.message = `${stop.label} — +${points.toLocaleString('en-US')}`;
  route.messageTimer = 3.2;
  route.combo = clamp(route.combo + SCORE.comboStep, 1, SCORE.comboCap);
  route.bestCombo = Math.max(route.bestCombo, route.combo);
  route.comboTimer = SCORE.comboWindowSeconds;
  return stop.kind;
}

export function routeFinished(route) {
  return route.index >= route.stops.length;
}

// Hangar economy: stamps buy upgrade levels between sorties.
export function upgradeCost(route, id) {
  const def = UPGRADES.find((u) => u.id === id);
  const level = route.upgrades[id];
  return level >= def.costs.length ? null : def.costs[level];
}

export function buyUpgrade(route, id) {
  const cost = upgradeCost(route, id);
  if (cost === null || route.stamps < cost) return false;
  route.stamps -= cost;
  route.upgrades[id] += 1;
  return true;
}

export function stopKindLabel(kind) {
  return { ring: 'PARCEL RING', landing: 'RUNWAY LANDING', lowpass: 'LOW PASS' }[kind] || kind;
}

export { rngPick };
