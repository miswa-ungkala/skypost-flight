// SKYPOST — Archipelago Mail Run. Game loop and state machine:
// title (attract flight over Harborlight) → flying the mail route →
// hangar between sorties → end-of-route report. Wires the flight
// model, missions, renderer, HUD, input and procedural audio.

import { buildWorld } from './world.js';
import { newPlaneState, stepFlight } from './flight.js';
import {
  newRoute, stepMissions, completeLandingStop, routeFinished,
  buyUpgrade, currentStop,
} from './missions.js';
import {
  makeCamera, drawSky, drawTerrain, drawRunway, drawTown,
  drawLighthouse, drawRing, drawClouds, drawStorms,
} from './render.js';
import { drawMailPlane, drawPlaneShadow, drawBalloons, drawBirdFlocks, drawRivalPlane } from './aircraft.js';
import { drawHud } from './hud.js';
import { drawTitleScreen, drawHangarScreen, drawEndScreen, drawPauseScreen } from './screens.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { applyShotScene } from './shots.js';
import { clamp, hash2 } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

const game = {
  width: 1280,
  height: 800,
  seed,
  world: buildWorld(seed),
  route: null,
  plane: null,
  state: 'title',
  paused: false,
  time: 0,
  hangarIsland: 'Harborlight',
  hangarIndex: 0,
  endTitle: '',
  endReason: '',
  stormy: false,
  particles: [],
  landedTimer: 0,
  stallBeepTimer: 0,
  damageFlash: 0,
};
game.route = newRoute(game.world, seed);
game.plane = spawnAirborne(game);

const input = makeInput(canvas);
const audio = makeAudio();

function spawnAirborne(g) {
  const home = g.world.islands[0];
  const stop = currentStop(g.route);
  const x = home.x - 500;
  const z = home.z - 900;
  return newPlaneState({
    x, z, alt: 260,
    heading: Math.atan2(stop.x - x, stop.z - z),
    speed: 48, throttle: 0.66,
  });
}

function resetRoute() {
  game.world = buildWorld(game.seed);
  game.route = newRoute(game.world, game.seed);
  game.plane = spawnAirborne(game);
  game.particles = [];
  game.stormy = false;
  game.state = 'flying';
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  game.width = window.innerWidth;
  game.height = window.innerHeight;
  canvas.width = Math.round(game.width * dpr);
  canvas.height = Math.round(game.height * dpr);
  canvas.style.width = `${game.width}px`;
  canvas.style.height = `${game.height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function burst(x, y, colour, count = 26) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    game.particles.push({
      x, y,
      vx: Math.cos(a) * (60 + hash2(i, count) * 150),
      vy: Math.sin(a) * (60 + hash2(count, i) * 150) - 40,
      life: 0.9,
      colour,
    });
  }
}

function endRoute(title, reason) {
  game.endTitle = title;
  game.endReason = reason;
  game.state = 'ended';
}

function handlePresses(presses) {
  for (const key of presses) {
    audio.unlock();
    if (key === 'm') audio.toggleMute();
    if (game.state === 'title' && (key === 'enter' || key === ' ')) {
      game.state = 'flying';
      audio.click();
    } else if (game.state === 'ended' && key === 'r') {
      resetRoute();
    } else if (game.state === 'flying') {
      if (key === 'g') { game.plane.gearDown = !game.plane.gearDown; audio.click(); }
      if (key === 'f') { game.plane.flapsDown = !game.plane.flapsDown; audio.click(); }
      if (key === 'p' || key === 'escape') game.paused = !game.paused;
      if (key === 'r') resetRoute();
    } else if (game.state === 'hangar') {
      if (key === 'arrowup' || key === 'w') game.hangarIndex = (game.hangarIndex + 3) % 4;
      if (key === 'arrowdown' || key === 's') game.hangarIndex = (game.hangarIndex + 1) % 4;
      const ids = ['engine', 'tank', 'hull', 'magnet'];
      if (key === 'enter') {
        if (buyUpgrade(game.route, ids[game.hangarIndex])) audio.delivery();
        else audio.click();
      }
      if (['1', '2', '3', '4'].includes(key)) {
        game.hangarIndex = Number(key) - 1;
        if (buyUpgrade(game.route, ids[game.hangarIndex])) audio.delivery();
      }
      if (key === 't') takeOff();
    }
  }
}

function takeOff() {
  const plane = game.plane;
  plane.onGround = true;
  plane.speed = 0;
  plane.throttle = 0;
  plane.gearDown = true;
  game.state = 'flying';
  game.route.message = 'Throttle up (Shift), pitch up to lift off';
  game.route.messageTimer = 3.4;
  audio.click();
}

function enterHangar(islandName) {
  const plane = game.plane;
  const fuelMax = 100 * (1 + 0.35 * game.route.upgrades.tank);
  plane.fuel = fuelMax;
  plane.hull = 100;
  plane.engineOut = false;
  plane.speed = 0;
  plane.throttle = 0;
  game.hangarIsland = islandName;
  game.hangarIndex = 0;
  game.state = 'hangar';
  if (routeFinished(game.route)) {
    endRoute('Route Complete!', 'Every parcel delivered — the archipelago thanks you.');
  }
}

function stepFlying(dt) {
  const plane = game.plane;
  const controls = input.flightControls();
  const events = stepFlight(plane, controls, game.world, game.route.upgrades, dt);
  game.stormy = plane.inStorm;

  const delivered = stepMissions(game.route, plane, game.route.upgrades, dt);
  if (delivered) {
    audio.delivery();
    burst(game.width / 2, game.height * 0.42, '#f2762e');
    burst(game.width / 2, game.height * 0.42, '#17a2b0', 16);
  }

  for (const event of events) {
    if (event === 'landed' || event === 'rough-landing') {
      const smooth = event === 'landed';
      completeLandingStop(game.route, plane, smooth);
      audio.landing(smooth);
      game.route.message = smooth ? 'Smooth landing!' : 'Rough landing — hull dented';
      game.route.messageTimer = 2.6;
      game.landedTimer = 0;
    } else if (event === 'crashed' || event === 'ditched') {
      audio.crash();
      game.damageFlash = 1;
      if (plane.hull <= 0 || event === 'ditched') {
        endRoute(
          event === 'ditched' ? 'Ditched at Sea' : 'Crashed',
          event === 'ditched'
            ? 'The mail floats, the plane does not. Gear down on a strip next time.'
            : 'A strip, lined up, gear down, gentle sink — that is a landing.',
        );
      } else {
        game.route.message = 'Hard arrival! Hull badly dented';
        game.route.messageTimer = 3;
        plane.onGround = true;
        game.landedTimer = 0;
      }
    } else if (event === 'fuel-empty') {
      game.route.message = 'Tank dry — glide to the nearest strip';
      game.route.messageTimer = 3.4;
    } else if (event === 'turn-back') {
      game.route.message = 'Edge of the mail route — turn back';
      game.route.messageTimer = 2.4;
    } else if (event === 'liftoff') {
      game.route.message = 'Airborne!';
      game.route.messageTimer = 1.6;
    }
  }

  if (plane.stalled) {
    game.stallBeepTimer -= dt;
    if (game.stallBeepTimer <= 0) {
      audio.stallWarning();
      game.stallBeepTimer = 0.55;
    }
  }
  if (plane.hull <= 0 && game.state === 'flying') {
    endRoute('Hull Gave Out', 'Storms and hard arrivals add up. The hangar patches you free.');
  }

  // Rolling to a stop on a strip opens the hangar.
  if (plane.onGround && game.state === 'flying') {
    game.landedTimer += dt;
    if (plane.speed < 7 && game.landedTimer > 0.7) {
      const island = game.world.islands.reduce((best, i) =>
        Math.hypot(i.x - plane.x, i.z - plane.z) < Math.hypot(best.x - plane.x, best.z - plane.z) ? i : best,
      game.world.islands[0]);
      enterHangar(island.name);
    }
  }
  audio.update(plane, true);
}

function stepTitle(dt) {
  // Attract flight: a lazy circuit of Harborlight behind the board.
  const home = game.world.islands[0];
  const a = game.time * 0.09;
  const plane = game.plane;
  plane.x = home.x + Math.sin(a) * 780;
  plane.z = home.z + Math.cos(a) * 780;
  plane.alt = 250 + Math.sin(game.time * 0.4) * 26;
  plane.heading = a + Math.PI / 2;
  plane.roll = 0.42;
  plane.pitch = 0.02;
  plane.speed = 48;
  plane.throttle = 0.66;
  plane.verticalSpeed = Math.cos(game.time * 0.4) * 10;
  audio.update(plane, false);
  void dt;
}

function stepParticles(dt) {
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 190 * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

function render() {
  const { width: W, height: H, plane, world, route } = game;
  const cam = makeCamera(plane, W, H);
  drawSky(ctx, cam, game.time, game.stormy);
  drawTerrain(ctx, cam, world, game.time);
  const stop = currentStop(route);
  for (const runway of world.runways) {
    drawRunway(ctx, cam, runway, Boolean(stop && stop.kind === 'landing' && stop.island.runway === runway));
  }
  drawTown(ctx, cam, world);
  drawLighthouse(ctx, cam, world, game.time);
  for (const s of route.stops) {
    if (s.kind === 'ring' && !s.done) drawRing(ctx, cam, s, game.time, s === stop);
  }
  drawStorms(ctx, cam, world, game.time);
  drawBalloons(ctx, cam, world, game.time);
  drawBirdFlocks(ctx, cam, world, game.time);
  drawRivalPlane(ctx, cam, world, game.time);
  drawPlaneShadow(ctx, cam, plane, world);
  drawClouds(ctx, cam, world, game.time);

  // The mail plane, low and centred, nodding with pitch. On the
  // title screen it banks off to the left of the mission board.
  if (game.state === 'title') {
    drawMailPlane(ctx, plane, W * 0.15, H * 0.7, W * 0.21, game.time);
  } else {
    const planeY = H * 0.62 - plane.pitch * H * 0.16;
    drawMailPlane(ctx, plane, W / 2, planeY, W * 0.285, game.time);
  }

  for (const p of game.particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (plane.inStorm) drawRain(W, H);
  if (game.damageFlash > 0) {
    ctx.fillStyle = `rgba(214,69,65,${game.damageFlash * 0.28})`;
    ctx.fillRect(0, 0, W, H);
  }

  if (game.state === 'flying') drawHud(ctx, game);
  if (game.state === 'title') drawTitleScreen(ctx, game);
  if (game.state === 'hangar') drawHangarScreen(ctx, game);
  if (game.state === 'ended') drawEndScreen(ctx, game);
  if (game.paused && game.state === 'flying') drawPauseScreen(ctx, game);
}

function drawRain(W, H) {
  ctx.strokeStyle = 'rgba(215,238,250,0.5)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 90; i++) {
    const x = hash2(i * 31, Math.floor(game.time * 9)) * W;
    const y = hash2(i * 17, Math.floor(game.time * 11)) * H;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 9, y + 30);
    ctx.stroke();
  }
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  handlePresses(input.takePresses());
  if (!game.paused) {
    game.time += dt;
    game.damageFlash = Math.max(0, game.damageFlash - dt * 1.6);
    if (game.state === 'flying') stepFlying(dt);
    else if (game.state === 'title') stepTitle(dt);
    stepParticles(dt);
  }
  render();
  requestAnimationFrame(frame);
}

if (shot) {
  // Screenshot scene: compose, settle particles, render once, freeze.
  applyShotScene(game, shot);
  render();
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}

window.__skypost = game;
