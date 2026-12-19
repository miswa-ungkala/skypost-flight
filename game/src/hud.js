// Flight HUD: twelve grouped systems on bright cream panels —
// score and combo, heading tape, mission banner, minimap with wind,
// altitude / speed / vertical-speed instruments, throttle, fuel and
// hull, the delivery checklist, target arrow and control lamps.
// Numbers are large and dark so the frame reads at 768px and 300px.

import { PALETTE, FONT } from './config.js';
import { clamp, headingDegrees, TAU } from './random.js';
import { bearingTo } from './flight.js';
import { currentStop, stopKindLabel } from './missions.js';

export function panel(ctx, x, y, w, h, radius = 14) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
}

export function drawHud(ctx, game) {
  const { plane, route, world } = game;
  const W = game.width;
  const H = game.height;
  const u = W / 1280;

  drawScorePanel(ctx, route, u);
  drawHeadingTape(ctx, plane, W, u);
  drawMissionBanner(ctx, game, W, u);
  drawMinimap(ctx, game, W, u);
  drawInstruments(ctx, plane, H, u);
  drawFuelHullPanel(ctx, game, W, u);
  drawChecklist(ctx, route, H, u);
  drawControlLamps(ctx, plane, W, H, u);
  drawTargetArrow(ctx, game, W, H, u);
  drawWarnings(ctx, game, W, H, u);
  drawMessageToast(ctx, route, W, H, u);
}

function drawScorePanel(ctx, route, u) {
  panel(ctx, 18 * u, 16 * u, 252 * u, 96 * u);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = FONT.label(15 * u);
  ctx.fillText('SCORE', 36 * u, 42 * u);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.number(46 * u);
  ctx.fillText(route.score.toLocaleString('en-US'), 34 * u, 90 * u);
  if (route.combo > 1) {
    ctx.fillStyle = PALETTE.orange;
    ctx.font = FONT.number(30 * u);
    ctx.fillText(`×${route.combo.toFixed(1)}`, 196 * u, 88 * u);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = FONT.label(12 * u);
    ctx.fillText('COMBO', 198 * u, 46 * u);
    // Combo clock draining.
    ctx.fillStyle = 'rgba(20,50,74,0.15)';
    ctx.fillRect(196 * u, 96 * u, 58 * u, 6 * u);
    ctx.fillStyle = PALETTE.orange;
    ctx.fillRect(196 * u, 96 * u, 58 * u * clamp(route.comboTimer / 26, 0, 1), 6 * u);
  }
}

function drawHeadingTape(ctx, plane, W, u) {
  const w = 380 * u;
  const x = W / 2 - w / 2;
  panel(ctx, x, 16 * u, w, 58 * u);
  const hdg = headingDegrees(plane.heading);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 6 * u, 16 * u, w - 12 * u, 58 * u, 12 * u);
  ctx.clip();
  ctx.font = FONT.label(17 * u);
  ctx.textAlign = 'center';
  const firstTick = Math.floor((hdg - 60) / 15) * 15;
  for (let tick = firstTick; tick <= hdg + 60; tick += 15) {
    const value = ((tick % 360) + 360) % 360;
    const px = W / 2 + (tick - hdg) * 2.9 * u;
    const cardinal = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[value];
    ctx.fillStyle = cardinal ? PALETTE.orange : PALETTE.inkSoft;
    if (cardinal || value % 30 === 0) {
      ctx.fillText(cardinal || String(value / 10).padStart(2, '0'), px, 44 * u);
    }
    ctx.fillRect(px - 1, 52 * u, 2, (value % 45 === 0 ? 12 : 7) * u);
  }
  ctx.restore();
  ctx.textAlign = 'left';
  // Centre caret and the exact heading number.
  ctx.fillStyle = PALETTE.orange;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 8 * u, 16 * u);
  ctx.lineTo(W / 2 + 8 * u, 16 * u);
  ctx.lineTo(W / 2, 28 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.number(24 * u);
  ctx.textAlign = 'center';
  ctx.fillText(`${String(hdg).padStart(3, '0')}°`, W / 2, 70 * u);
  ctx.textAlign = 'left';
}

function drawMissionBanner(ctx, game, W, u) {
  const stop = currentStop(game.route);
  const w = 560 * u;
  const x = W / 2 - w / 2;
  panel(ctx, x, 86 * u, w, 64 * u);
  if (!stop) {
    ctx.fillStyle = PALETTE.green;
    ctx.font = FONT.number(26 * u);
    ctx.textAlign = 'center';
    ctx.fillText('ROUTE COMPLETE — land anywhere to finish', W / 2, 127 * u);
    ctx.textAlign = 'left';
    return;
  }
  const { distance } = bearingTo(game.plane, stop.x, stop.z);
  ctx.fillStyle = PALETTE.orange;
  ctx.font = FONT.label(15 * u);
  ctx.fillText(`${stopKindLabel(stop.kind)}  ·  STOP ${game.route.index + 1}/${game.route.stops.length}`, x + 22 * u, 112 * u);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.number(27 * u);
  ctx.fillText(stop.label, x + 20 * u, 141 * u);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.teal;
  ctx.font = FONT.number(30 * u);
  ctx.fillText(distance >= 1000 ? `${(distance / 1000).toFixed(1)} km` : `${Math.round(distance)} m`, x + w - 20 * u, 141 * u);
  ctx.textAlign = 'left';
}

function drawMinimap(ctx, game, W, u) {
  const size = 196 * u;
  const x = W - size - 18 * u;
  const y = 16 * u;
  panel(ctx, x, y, size, size + 34 * u);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = FONT.label(14 * u);
  ctx.fillText('ARCHIPELAGO', x + 16 * u, y + 26 * u);
  const cx = x + size / 2;
  const cy = y + 34 * u + size / 2 - 8 * u;
  const scale = (size / 2 - 12 * u) / 5600;
  // Sea disc, then islands, then the route.
  ctx.fillStyle = '#bfe6ef';
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2 - 10 * u, 0, TAU);
  ctx.fill();
  for (const island of game.world.islands) {
    ctx.fillStyle = '#69b96a';
    ctx.beginPath();
    ctx.arc(cx + island.x * scale, cy - island.z * scale, Math.max(3 * u, island.radius * scale), 0, TAU);
    ctx.fill();
    if (island.runway) {
      ctx.fillStyle = '#4a5a68';
      ctx.fillRect(cx + island.x * scale - 4 * u, cy - island.z * scale - 1.2 * u, 8 * u, 2.4 * u);
    }
  }
  const stop = currentStop(game.route);
  if (stop) {
    ctx.strokeStyle = PALETTE.orange;
    ctx.lineWidth = 2.6 * u;
    ctx.beginPath();
    ctx.arc(cx + stop.x * scale, cy - stop.z * scale, 9 * u, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = PALETTE.orange;
    ctx.beginPath();
    ctx.arc(cx + stop.x * scale, cy - stop.z * scale, 3.4 * u, 0, TAU);
    ctx.fill();
  }
  for (const storm of game.world.storms) {
    ctx.fillStyle = 'rgba(74,92,112,0.75)';
    ctx.beginPath();
    ctx.arc(cx + storm.x * scale, cy - storm.z * scale, storm.radius * scale, 0, TAU);
    ctx.fill();
  }
  // Plane arrow.
  const px = cx + game.plane.x * scale;
  const py = cy - game.plane.z * scale;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(game.plane.heading);
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.moveTo(0, -10 * u);
  ctx.lineTo(6.5 * u, 8 * u);
  ctx.lineTo(0, 4 * u);
  ctx.lineTo(-6.5 * u, 8 * u);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Wind readout under the map.
  const wind = game.world.wind;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.label(15 * u);
  ctx.fillText(`WIND ${String(wind.fromDegrees).padStart(3, '0')}° · ${Math.round(wind.speed * 3.6)} km/h`, x + 16 * u, y + size + 24 * u);
}

function drawInstruments(ctx, plane, H, u) {
  const y = H - 272 * u;
  panel(ctx, 18 * u, y, 228 * u, 256 * u);
  const rows = [
    ['ALTITUDE', `${Math.round(plane.alt).toLocaleString('en-US')}`, 'm'],
    ['SPEED', `${Math.round(plane.speed * 3.6)}`, 'km/h'],
    ['CLIMB', `${plane.verticalSpeed >= 0 ? '+' : ''}${plane.verticalSpeed.toFixed(1)}`, 'm/s'],
  ];
  rows.forEach(([label, value, unit], i) => {
    const ry = y + 34 * u + i * 62 * u;
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = FONT.label(14 * u);
    ctx.fillText(label, 36 * u, ry);
    ctx.fillStyle = plane.stalled && label === 'SPEED' ? PALETTE.red : PALETTE.ink;
    ctx.font = FONT.number(42 * u);
    ctx.fillText(value, 34 * u, ry + 40 * u);
    const vw = ctx.measureText(value).width;
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = FONT.label(15 * u);
    ctx.fillText(unit, 42 * u + vw, ry + 40 * u);
  });
  // Throttle bar along the panel foot.
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = FONT.label(13 * u);
  ctx.fillText('THROTTLE', 36 * u, y + 232 * u);
  ctx.fillStyle = 'rgba(20,50,74,0.15)';
  ctx.beginPath();
  ctx.roundRect(118 * u, y + 220 * u, 112 * u, 13 * u, 6 * u);
  ctx.fill();
  ctx.fillStyle = plane.engineOut ? PALETTE.red : PALETTE.teal;
  ctx.beginPath();
  ctx.roundRect(118 * u, y + 220 * u, 112 * u * plane.throttle, 13 * u, 6 * u);
  ctx.fill();
}

function drawFuelHullPanel(ctx, game, W, u) {
  const w = 232 * u;
  const x = W - w - 18 * u;
  const y = 262 * u;
  panel(ctx, x, y, w, 150 * u);
  const fuelMax = 100 * (1 + 0.35 * game.route.upgrades.tank);
  bar(ctx, x + 18 * u, y + 18 * u, w - 36 * u, 'FUEL', game.plane.fuel / fuelMax,
    game.plane.fuel < 22 ? PALETTE.red : PALETTE.amber, `${Math.round(game.plane.fuel)}`, u);
  bar(ctx, x + 18 * u, y + 74 * u, w - 36 * u, 'HULL', game.plane.hull / 100,
    game.plane.hull < 35 ? PALETTE.red : PALETTE.green, `${Math.round(game.plane.hull)}%`, u);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = FONT.label(14 * u);
  ctx.fillText('STAMPS', x + 18 * u, y + 136 * u);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.number(24 * u);
  ctx.fillText(`✉ ${game.route.stamps}`, x + 82 * u, y + 138 * u);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = FONT.label(13 * u);
  ctx.fillText('PARCELS', x + 138 * u, y + 136 * u);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.number(24 * u);
  ctx.textAlign = 'right';
  ctx.fillText(`${game.route.stops.length - game.route.index}`, x + w - 18 * u, y + 138 * u);
  ctx.textAlign = 'left';
}

function bar(ctx, x, y, w, label, fraction, colour, value, u) {
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = FONT.label(14 * u);
  ctx.fillText(label, x, y + 14 * u);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.number(22 * u);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w, y + 16 * u);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(20,50,74,0.15)';
  ctx.beginPath();
  ctx.roundRect(x, y + 24 * u, w, 15 * u, 7 * u);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y + 24 * u, w * clamp(fraction, 0, 1), 15 * u, 7 * u);
  ctx.fill();
}

function drawChecklist(ctx, route, H, u) {
  const w = 252 * u;
  const h = 44 * u + route.stops.length * 30 * u;
  const y = H - h - 292 * u;
  panel(ctx, 18 * u, y, w, h);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = FONT.label(14 * u);
  ctx.fillText(`MAIL ROUTE · ${route.deliveries}/${route.stops.length} DELIVERED`, 34 * u, y + 28 * u);
  route.stops.forEach((stop, i) => {
    const ry = y + 58 * u + i * 30 * u;
    const current = i === route.index;
    ctx.fillStyle = stop.done ? PALETTE.green : current ? PALETTE.orange : 'rgba(20,50,74,0.25)';
    ctx.beginPath();
    ctx.arc(42 * u, ry - 6 * u, 9 * u, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = FONT.number(13 * u);
    ctx.textAlign = 'center';
    ctx.fillText(stop.done ? '✓' : String(i + 1), 42 * u, ry - 1.5 * u);
    ctx.textAlign = 'left';
    ctx.fillStyle = stop.done ? PALETTE.inkSoft : PALETTE.ink;
    ctx.font = current ? FONT.number(17 * u) : FONT.body(16 * u);
    const label = stop.label
      .replace('Deliver to ', '')
      .replace('Land at ', 'Land · ')
      .replace('Low pass over ', 'Low pass · ')
      .replace(' lighthouse', '');
    ctx.fillText(label, 60 * u, ry);
  });
}

function drawControlLamps(ctx, plane, W, H, u) {
  const w = 232 * u;
  const x = W - w - 18 * u;
  const y = H - 118 * u;
  panel(ctx, x, y, w, 102 * u);
  const lamps = [
    ['GEAR', plane.gearDown ? 'DOWN' : 'UP', plane.gearDown],
    ['FLAPS', plane.flapsDown ? 'DOWN' : 'UP', plane.flapsDown],
  ];
  lamps.forEach(([label, value, on], i) => {
    const ly = y + 34 * u + i * 34 * u;
    ctx.fillStyle = on ? PALETTE.green : 'rgba(20,50,74,0.25)';
    ctx.beginPath();
    ctx.arc(x + 26 * u, ly - 6 * u, 8 * u, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = FONT.number(18 * u);
    ctx.fillText(`${label} ${value}`, x + 44 * u, ly);
  });
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = FONT.body(13.5 * u);
  ctx.fillText('←→ roll · ↑↓ pitch · Shift throttle', x + 18 * u, y + 92 * u);
}

function drawTargetArrow(ctx, game, W, H, u) {
  const stop = currentStop(game.route);
  if (!stop) return;
  const { relative, distance } = bearingTo(game.plane, stop.x, stop.z);
  const cx = W / 2;
  const cy = H * 0.535;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(relative);
  ctx.fillStyle = 'rgba(242,118,46,0.92)';
  ctx.beginPath();
  ctx.moveTo(0, -26 * u);
  ctx.lineTo(13 * u, 8 * u);
  ctx.lineTo(0, 1 * u);
  ctx.lineTo(-13 * u, 8 * u);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.number(19 * u);
  ctx.textAlign = 'center';
  ctx.fillText(distance >= 1000 ? `${(distance / 1000).toFixed(1)} km` : `${Math.round(distance)} m`, cx, cy + 34 * u);
  ctx.textAlign = 'left';
}

function drawWarnings(ctx, game, W, H, u) {
  const warnings = [];
  if (game.plane.stalled) warnings.push(['STALL — nose down, add throttle', PALETTE.red]);
  if (game.plane.inStorm) warnings.push(['STORM CELL — hull taking damage', PALETTE.red]);
  if (game.plane.engineOut) warnings.push(['ENGINE OUT — glide to a strip', PALETTE.red]);
  else if (game.plane.fuel < 22) warnings.push(['LOW FUEL — land to refuel', PALETTE.amber]);
  warnings.forEach(([text, colour], i) => {
    const w = 470 * u;
    const x = W / 2 - w / 2;
    const y = H * 0.2 + i * 52 * u;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.roundRect(x, y, w, 44 * u, 12 * u);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = FONT.number(21 * u);
    ctx.textAlign = 'center';
    ctx.fillText(`⚠ ${text}`, W / 2, y + 30 * u);
    ctx.textAlign = 'left';
  });
}

function drawMessageToast(ctx, route, W, H, u) {
  if (route.messageTimer <= 0 || !route.message) return;
  const alpha = clamp(route.messageTimer / 0.6, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  const w = 560 * u;
  panel(ctx, W / 2 - w / 2, H * 0.76, w, 56 * u);
  ctx.fillStyle = PALETTE.green;
  ctx.font = FONT.number(25 * u);
  ctx.textAlign = 'center';
  ctx.fillText(`✓ ${route.message}`, W / 2, H * 0.76 + 38 * u);
  ctx.textAlign = 'left';
  ctx.restore();
}
