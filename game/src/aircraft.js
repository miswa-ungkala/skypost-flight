// Aircraft and sky traffic, drawn as built shapes rather than
// silhouettes: the mail plane from chase view with deflecting
// ailerons, spinning prop blur, gear and flaps that show their
// state; plus balloons, bird flocks and the rival mail plane.

import { PALETTE } from './config.js';
import { clamp, TAU } from './random.js';

// The player's plane, centred low in frame, banking with roll and
// nodding with pitch. size is the wingspan in pixels.
export function drawMailPlane(ctx, plane, cx, cy, size, time) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.92);
  const s = size / 100; // draw in a 100-unit wingspan space
  ctx.scale(s, s);
  const pitchSquash = 1 - Math.abs(plane.pitch) * 0.35;
  ctx.scale(1, pitchSquash);

  // Tailplane and fin, behind the fuselage.
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath();
  ctx.moveTo(-17, 15);
  ctx.lineTo(17, 15);
  ctx.lineTo(13, 20);
  ctx.lineTo(-13, 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.orange;
  ctx.beginPath();
  ctx.moveTo(-2.4, 16);
  ctx.lineTo(0, -4);
  ctx.lineTo(2.4, 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath();
  ctx.arc(0, 4, 2.1, 0, TAU);
  ctx.fill();

  // Main wing with ailerons that deflect against the roll input.
  const aileron = clamp(plane.roll, -1, 1) * 5;
  wingHalf(ctx, -1, -aileron);
  wingHalf(ctx, 1, aileron);
  if (plane.flapsDown) {
    ctx.fillStyle = '#0a5f68';
    ctx.fillRect(-26, 4.5, 17, 4.6);
    ctx.fillRect(9, 4.5, 17, 4.6);
  }

  // Fuselage: cream body, teal cheatline, orange nose band.
  const body = ctx.createLinearGradient(0, -16, 0, 20);
  body.addColorStop(0, '#fffaf0');
  body.addColorStop(0.55, '#f7ead2');
  body.addColorStop(1, '#e3cda6');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 1, 8.6, 19, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,50,74,0.35)';
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath();
  ctx.ellipse(0, 8, 8.2, 3.4, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = PALETTE.orange;
  ctx.beginPath();
  ctx.ellipse(0, -12.5, 6.4, 4.6, 0, 0, TAU);
  ctx.fill();

  // Canopy glass with a sky glint, and the parcel crate slung below.
  const glass = ctx.createLinearGradient(-4, -9, 4, 2);
  glass.addColorStop(0, '#bfe9f7');
  glass.addColorStop(0.5, '#5fb6d9');
  glass.addColorStop(1, '#2c7ea8');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -3.5, 4.6, 7.5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-1.7, -7, 1.3, 3.4, -0.35, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(-4.4, 13.5, 8.8, 6.4);
  ctx.strokeStyle = '#8a5a28';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(-4.4, 13.5, 8.8, 6.4);
  ctx.beginPath();
  ctx.moveTo(-4.4, 16.7);
  ctx.lineTo(4.4, 16.7);
  ctx.stroke();

  // Landing gear: legs and wheels when down, clean belly when up.
  if (plane.gearDown) {
    ctx.strokeStyle = '#33506a';
    ctx.lineWidth = 1.7;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 5, 9);
      ctx.lineTo(side * 8.5, 19);
      ctx.stroke();
      ctx.fillStyle = '#22384c';
      ctx.beginPath();
      ctx.ellipse(side * 8.5, 20.6, 2.5, 3.4, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#cfd8de';
      ctx.beginPath();
      ctx.arc(side * 8.5, 20.6, 1.1, 0, TAU);
      ctx.fill();
    }
  }

  // Propeller blur disc and spinner, ahead of the nose.
  const spin = time * (14 + plane.throttle * 46);
  ctx.fillStyle = 'rgba(30,45,60,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, -16.5, 15.5, 3.1, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,45,60,0.4)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 2; i++) {
    const a = spin + i * Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -14.5, -16.5 + Math.sin(a) * 2.7);
    ctx.lineTo(Math.cos(a) * 14.5, -16.5 - Math.sin(a) * 2.7);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.orange;
  ctx.beginPath();
  ctx.ellipse(0, -16.5, 2.2, 1.7, 0, 0, TAU);
  ctx.fill();

  // Wingtip lights: red left, green right, blinking strobe.
  ctx.fillStyle = '#e5484d';
  ctx.beginPath();
  ctx.arc(-49, -1, 1.7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#37c978';
  ctx.beginPath();
  ctx.arc(49, -1, 1.7, 0, TAU);
  ctx.fill();
  if (Math.sin(time * 6) > 0.86) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(0, 18, 2.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function wingHalf(ctx, side, aileronDrop) {
  const grad = ctx.createLinearGradient(0, -6, 0, 8);
  grad.addColorStop(0, '#19a7b5');
  grad.addColorStop(1, '#0b6b75');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(side * 4, -5);
  ctx.lineTo(side * 50, -2.5);
  ctx.lineTo(side * 50, 1.5 + aileronDrop * 0.35);
  ctx.lineTo(side * 30, 4.5 + aileronDrop * 0.2);
  ctx.lineTo(side * 4, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,50,74,0.4)';
  ctx.lineWidth = 0.7;
  ctx.stroke();
  // Cream tip band with an orange stripe, like a mail livery.
  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath();
  ctx.moveTo(side * 41, -3.1);
  ctx.lineTo(side * 50, -2.5);
  ctx.lineTo(side * 50, 1.5 + aileronDrop * 0.35);
  ctx.lineTo(side * 41, 2.6 + aileronDrop * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.orange;
  ctx.fillRect(side > 0 ? 44.5 : -47.5, -2.9, 3, 5.2);
}

// Soft shadow on the ground below the plane — the landing aid your
// eye actually uses on final approach.
export function drawPlaneShadow(ctx, cam, plane, world) {
  const ground = Math.max(0, world.heightAt(plane.x, plane.z));
  const p = cam.project(plane.x, ground + 0.4, plane.z);
  if (!p) return;
  const heightAbove = plane.alt - ground;
  const alpha = clamp(0.42 - heightAbove / 900, 0.05, 0.42);
  const w = clamp(15 * p.scale * (1 + heightAbove / 500), 4, 150);
  ctx.fillStyle = `rgba(10,40,55,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w, w * 0.22, 0, 0, TAU);
  ctx.fill();
}

const BALLOON_COLOURS = [
  ['#e5484d', '#fff3da'], ['#f2762e', '#fff3da'], ['#17a2b0', '#fff3da'],
  ['#7a5fd0', '#ffe9f4'], ['#2e9e5b', '#fff3da'],
];

export function drawBalloons(ctx, cam, world, time) {
  for (const balloon of world.balloons) {
    const x = balloon.x + Math.sin(time * 0.05 + balloon.phase) * 160;
    const z = balloon.z + Math.cos(time * 0.04 + balloon.phase) * 160;
    const alt = balloon.alt + Math.sin(time * 0.35 + balloon.phase) * 9;
    const p = cam.project(x, alt, z);
    if (!p || p.depth > 4200) continue;
    const r = 26 * p.scale;
    if (r < 2.5) continue;
    const [main, stripe] = BALLOON_COLOURS[Math.floor(balloon.hue * BALLOON_COLOURS.length) % BALLOON_COLOURS.length];
    for (let i = -2; i <= 2; i++) {
      ctx.fillStyle = i % 2 ? stripe : main;
      ctx.beginPath();
      ctx.ellipse(p.x + i * r * 0.34, p.y, r * 0.36, r * 1.12, 0, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(20,50,74,0.5)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.4, p.y + r * 0.95);
    ctx.lineTo(p.x - r * 0.22, p.y + r * 1.45);
    ctx.moveTo(p.x + r * 0.4, p.y + r * 0.95);
    ctx.lineTo(p.x + r * 0.22, p.y + r * 1.45);
    ctx.stroke();
    ctx.fillStyle = '#a86f36';
    ctx.fillRect(p.x - r * 0.26, p.y + r * 1.45, r * 0.52, r * 0.4);
  }
}

export function drawBirdFlocks(ctx, cam, world, time) {
  for (const flock of world.flocks) {
    const travel = (time * 17 + flock.phase * 300) % 2600;
    const cx = flock.x + Math.sin(flock.heading) * travel;
    const cz = flock.z + Math.cos(flock.heading) * travel;
    for (let i = 0; i < flock.count; i++) {
      const side = i % 2 ? 1 : -1;
      const rank = Math.ceil(i / 2);
      const bx = cx - Math.sin(flock.heading) * rank * 16 + Math.cos(flock.heading) * side * rank * 13;
      const bz = cz - Math.cos(flock.heading) * rank * 16 - Math.sin(flock.heading) * side * rank * 13;
      const p = cam.project(bx, flock.alt + Math.sin(time * 2 + i) * 3, bz);
      if (!p || p.depth > 3000) continue;
      const w = clamp(3.4 * p.scale, 1.6, 15);
      const flap = Math.sin(time * 9 + flock.phase + i * 0.8) * w * 0.55;
      ctx.strokeStyle = 'rgba(20,50,74,0.85)';
      ctx.lineWidth = clamp(w * 0.16, 1, 2.6);
      ctx.beginPath();
      ctx.moveTo(p.x - w, p.y + flap);
      ctx.quadraticCurveTo(p.x - w * 0.3, p.y - w * 0.25, p.x, p.y);
      ctx.quadraticCurveTo(p.x + w * 0.3, p.y - w * 0.25, p.x + w, p.y + flap);
      ctx.stroke();
    }
  }
}

// The rival mail plane, forever circling its island with its own
// parcel — company in the sky and a scale cue for the terrain.
export function drawRivalPlane(ctx, cam, world, time) {
  const rival = world.rival;
  const a = rival.phase + time * 0.11;
  const x = rival.island.x + Math.sin(a) * rival.radius;
  const z = rival.island.z + Math.cos(a) * rival.radius;
  const p = cam.project(x, rival.alt + Math.sin(time * 0.8) * 6, z);
  if (!p || p.depth > 4200) return;
  const size = clamp(30 * p.scale, 3, 120);
  const fakePlane = { roll: 0.5, pitch: 0, throttle: 0.7, gearDown: false, flapsDown: false };
  drawMailPlane(ctx, fakePlane, p.x, p.y, size, time);
}
