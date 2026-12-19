// The flight model: throttle, pitch and roll discipline, stalls,
// wind drift, fuel burn and the moment of truth at the ground.
// Pure state in, events out — no canvas, no DOM — so the same code
// flies the game and the headless checks.

import { PLANE } from './config.js';
import { clamp, angleDelta, TAU } from './random.js';
import { runwayAt, stormAt } from './world.js';

export function newPlaneState(spawn) {
  return {
    x: spawn.x,
    z: spawn.z,
    alt: spawn.alt,
    heading: spawn.heading,
    pitch: 0,
    roll: 0,
    speed: spawn.speed ?? PLANE.cruiseSpeed,
    throttle: spawn.throttle ?? 0.62,
    verticalSpeed: 0,
    fuel: spawn.fuel ?? PLANE.fuelCapacity,
    hull: spawn.hull ?? 100,
    gearDown: spawn.gearDown ?? false,
    flapsDown: false,
    onGround: false,
    stalled: false,
    inStorm: false,
    engineOut: false,
    distanceFlown: 0,
  };
}

// input: { roll: -1..1, pitch: -1..1, throttleDelta: -1..1 }
// mods:  upgrade levels { engine, tank, hull, magnet }
// Returns a list of event strings: 'stall', 'storm', 'landed',
// 'rough-landing', 'crashed', 'ditched', 'fuel-empty', 'turn-back'.
export function stepFlight(plane, input, world, mods, dt) {
  const events = [];
  const maxSpeed = PLANE.maxSpeed * (1 + 0.12 * mods.engine);

  // Controls answer at every speed, but a slow wing answers softly.
  const authority = clamp(plane.speed / PLANE.cruiseSpeed, 0.35, 1.15);
  const rollTarget = input.roll * PLANE.maxRoll;
  plane.roll += clamp(rollTarget - plane.roll, -2.4 * dt, 2.4 * dt);
  const pitchTarget = input.pitch * PLANE.maxPitch * authority;
  plane.pitch += clamp(pitchTarget - plane.pitch, -1.5 * dt, 1.5 * dt);

  plane.throttle = clamp(plane.throttle + input.throttleDelta * 0.55 * dt, 0, 1);
  if (plane.fuel <= 0 && !plane.engineOut) {
    plane.engineOut = true;
    events.push('fuel-empty');
  }
  const thrust = plane.engineOut ? 0 : plane.throttle;
  plane.fuel = Math.max(0, plane.fuel - thrust * PLANE.fuelBurnPerSecond * dt);

  // Energy: throttle sets the speed the plane settles at, climbing
  // spends it and diving buys it back. Hauling the nose up at low
  // throttle is how you stall; flaps and gear add drag.
  const dragFactor = (plane.flapsDown ? 0.88 : 1) * (plane.gearDown ? 0.96 : 1);
  const settledSpeed = thrust * maxSpeed * dragFactor;
  const accel = (settledSpeed - plane.speed) * 0.16 - PLANE.turnGravity * Math.sin(plane.pitch) * 0.58;
  plane.speed = clamp(plane.speed + accel * dt, 0, maxSpeed * 1.28);

  const wasStalled = plane.stalled;
  plane.stalled = !plane.onGround && plane.speed < PLANE.stallSpeed;
  if (plane.stalled && !wasStalled) events.push('stall');
  if (plane.stalled) plane.pitch = Math.max(plane.pitch - 0.9 * dt, -0.42);

  // Banked wing turns the plane; flatter at low speed, eager at cruise.
  const turnRate = (PLANE.turnGravity * Math.tan(plane.roll)) / Math.max(plane.speed, 14);
  plane.heading = (plane.heading + turnRate * dt + TAU) % TAU;

  const liftSink = plane.stalled ? 9.5 : clamp((PLANE.stallSpeed + 6 - plane.speed) * 0.22, 0, 4.5);
  plane.verticalSpeed = plane.speed * Math.sin(plane.pitch) - liftSink;
  if (plane.flapsDown && !plane.stalled) {
    plane.verticalSpeed += 0.9 * clamp((plane.speed - 18) / 18, 0, 1);
  }

  // Wind shoves the airframe; storms shove harder and chew the hull.
  const windRad = (world.wind.fromDegrees * Math.PI) / 180;
  let driftX = -Math.sin(windRad) * world.wind.speed;
  let driftZ = -Math.cos(windRad) * world.wind.speed;
  const storm = stormAt(world, plane.x, plane.z, plane.alt);
  plane.inStorm = Boolean(storm) && !plane.onGround;
  if (plane.inStorm) {
    driftX += Math.sin(plane.alt * 0.05) * 7;
    driftZ += Math.cos(plane.alt * 0.04) * 7;
    plane.hull -= (1.5 / (1 + 0.45 * mods.hull)) * dt;
    if (!events.includes('storm')) events.push('storm');
  }

  const groundH = Math.max(0, world.heightAt(plane.x, plane.z));
  if (plane.onGround) {
    // Rolling on the strip: steer with roll input, lift off with pitch.
    plane.heading = (plane.heading + input.roll * 0.5 * dt + TAU) % TAU;
    plane.roll *= 0.8;
    plane.pitch = clamp(plane.pitch, -0.05, 0.3);
    plane.alt = groundH + PLANE.gearHeight;
    plane.verticalSpeed = 0;
    if (plane.speed > PLANE.stallSpeed + 7 && input.pitch > 0.25) {
      plane.onGround = false;
      plane.alt += 1.5;
      events.push('liftoff');
    }
  } else {
    plane.alt += plane.verticalSpeed * dt;
  }

  plane.x += (Math.sin(plane.heading) * plane.speed + driftX) * dt;
  plane.z += (Math.cos(plane.heading) * plane.speed + driftZ) * dt;
  plane.distanceFlown += plane.speed * dt;

  if (Math.hypot(plane.x, plane.z) > 5600) events.push('turn-back');

  // Ground contact: the landing judgement. A strip, lined up, gear
  // down, gentle sink — that is a landing. Anything else reads as
  // what it is: rough, a crash, or a ditching in the sea.
  if (!plane.onGround && plane.alt <= groundH + PLANE.gearHeight) {
    const strip = runwayAt(world, plane.x, plane.z);
    const sink = -plane.verticalSpeed;
    if (groundH <= 0.5 && !strip) {
      plane.hull = Math.min(plane.hull, 12);
      events.push('ditched');
    } else if (strip && plane.gearDown) {
      const alignment = Math.abs(angleDelta(plane.heading, strip.runway.heading));
      const aligned = alignment < 0.32 || alignment > Math.PI - 0.32;
      if (aligned && sink < 5.0 && plane.speed < 55 && Math.abs(plane.roll) < 0.3) {
        plane.onGround = true;
        plane.alt = groundH + PLANE.gearHeight;
        plane.pitch = 0;
        plane.roll = 0;
        events.push(sink < 1.8 ? 'landed' : 'rough-landing');
        if (sink >= 1.8) plane.hull -= 14 / (1 + 0.45 * mods.hull);
      } else {
        plane.hull -= (aligned ? 34 : 55) / (1 + 0.45 * mods.hull);
        events.push('crashed');
      }
    } else if (strip && !plane.gearDown) {
      plane.hull -= 30 / (1 + 0.45 * mods.hull);
      events.push('crashed');
    } else {
      plane.hull -= 60 / (1 + 0.45 * mods.hull);
      events.push('crashed');
    }
    plane.alt = Math.max(plane.alt, groundH + PLANE.gearHeight);
    if (events.includes('crashed') || events.includes('ditched')) plane.speed = 0;
  }

  plane.hull = clamp(plane.hull, 0, 100);
  return events;
}

// Where the nose points on the compass, and how far the target sits
// off it — the HUD's target arrow and the mission logic share this.
export function bearingTo(plane, tx, tz) {
  const dx = tx - plane.x;
  const dz = tz - plane.z;
  return {
    distance: Math.hypot(dx, dz),
    bearing: Math.atan2(dx, dz),
    relative: angleDelta(Math.atan2(dx, dz), plane.heading),
  };
}
