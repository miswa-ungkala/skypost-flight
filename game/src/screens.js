// Screens over the live scene: the title and mission board, the
// hangar where stamps buy upgrades between sorties, pause/help, and
// the end-of-route report. The world keeps rendering behind them.

import { PALETTE, FONT, UPGRADES } from './config.js';
import { panel } from './hud.js';
import { upgradeCost, stopKindLabel } from './missions.js';

export function drawTitleScreen(ctx, game) {
  const { width: W, height: H } = game;
  const u = W / 1280;
  ctx.fillStyle = 'rgba(16,48,72,0.34)';
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT.number(96 * u);
  ctx.shadowColor = 'rgba(10,40,60,0.45)';
  ctx.shadowBlur = 18 * u;
  ctx.shadowOffsetY = 5 * u;
  ctx.fillText('SKYPOST', W / 2, 168 * u);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = PALETTE.cream;
  ctx.font = FONT.number(30 * u);
  ctx.fillText('— Archipelago Mail Run —', W / 2, 212 * u);
  ctx.font = FONT.body(20 * u);
  ctx.fillText('Thread parcel rings, land on island strips, beat the storm cells home.', W / 2, 248 * u);
  ctx.textAlign = 'left';

  // Mission board: the whole route, up front.
  const bw = 620 * u;
  const bx = W / 2 - bw / 2;
  const by = 286 * u;
  panel(ctx, bx, by, bw, 64 * u + game.route.stops.length * 42 * u, 18 * u);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = FONT.label(16 * u);
  ctx.fillText("TODAY'S MAIL ROUTE", bx + 30 * u, by + 38 * u);
  ctx.textAlign = 'right';
  ctx.fillText('6 STOPS · CHAIN THEM FOR COMBO', bx + bw - 30 * u, by + 38 * u);
  ctx.textAlign = 'left';
  game.route.stops.forEach((stop, i) => {
    const ry = by + 82 * u + i * 42 * u;
    ctx.fillStyle = PALETTE.orange;
    ctx.beginPath();
    ctx.arc(bx + 44 * u, ry - 7 * u, 13 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = FONT.number(16 * u);
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), bx + 44 * u, ry - 1 * u);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = FONT.number(21 * u);
    ctx.fillText(stop.label, bx + 72 * u, ry);
    ctx.fillStyle = PALETTE.teal;
    ctx.font = FONT.label(15 * u);
    ctx.textAlign = 'right';
    ctx.fillText(stopKindLabel(stop.kind), bx + bw - 30 * u, ry);
    ctx.textAlign = 'left';
  });

  const promptY = by + 92 * u + game.route.stops.length * 42 * u;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.orange;
  ctx.beginPath();
  ctx.roundRect(W / 2 - 210 * u, promptY, 420 * u, 58 * u, 16 * u);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = FONT.number(26 * u);
  ctx.fillText('PRESS ENTER TO FLY', W / 2, promptY + 39 * u);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = FONT.body(17 * u);
  ctx.fillText('←→ / A D roll · ↑↓ pitch · Shift / Ctrl throttle · G gear · F flaps · mouse steers too', W / 2, promptY + 92 * u);
  ctx.textAlign = 'left';
}

export function drawHangarScreen(ctx, game) {
  const { width: W, height: H } = game;
  const u = W / 1280;
  ctx.fillStyle = 'rgba(16,48,72,0.30)';
  ctx.fillRect(0, 0, W, H);

  const bw = 760 * u;
  const bh = 560 * u;
  const bx = W / 2 - bw / 2;
  const by = H / 2 - bh / 2;
  panel(ctx, bx, by, bw, bh, 20 * u);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.number(40 * u);
  ctx.fillText(`Hangar — ${game.hangarIsland}`, bx + 36 * u, by + 58 * u);
  ctx.fillStyle = PALETTE.green;
  ctx.font = FONT.number(21 * u);
  ctx.fillText('✓ Refuelled · hull patched · parcels loaded', bx + 36 * u, by + 92 * u);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.number(30 * u);
  ctx.fillText(`✉ ${game.route.stamps} stamps`, bx + bw - 36 * u, by + 58 * u);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = FONT.label(15 * u);
  ctx.fillText(`SCORE ${game.route.score.toLocaleString('en-US')}`, bx + bw - 36 * u, by + 90 * u);
  ctx.textAlign = 'left';

  UPGRADES.forEach((upgrade, i) => {
    const ry = by + 128 * u + i * 88 * u;
    const level = game.route.upgrades[upgrade.id];
    const cost = upgradeCost(game.route, upgrade.id);
    const selected = game.hangarIndex === i;
    ctx.fillStyle = selected ? 'rgba(242,118,46,0.16)' : 'rgba(20,50,74,0.05)';
    ctx.strokeStyle = selected ? PALETTE.orange : PALETTE.panelEdge;
    ctx.lineWidth = selected ? 2.6 * u : 1.4 * u;
    ctx.beginPath();
    ctx.roundRect(bx + 28 * u, ry, bw - 56 * u, 76 * u, 14 * u);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = FONT.number(25 * u);
    ctx.fillText(`${i + 1}. ${upgrade.name}`, bx + 52 * u, ry + 34 * u);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = FONT.body(17 * u);
    ctx.fillText(upgrade.blurb, bx + 52 * u, ry + 60 * u);
    // Level pips.
    for (let p = 0; p < 3; p++) {
      ctx.fillStyle = p < level ? PALETTE.teal : 'rgba(20,50,74,0.18)';
      ctx.beginPath();
      ctx.arc(bx + bw - 196 * u + p * 30 * u, ry + 38 * u, 10 * u, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = 'right';
    if (cost === null) {
      ctx.fillStyle = PALETTE.green;
      ctx.font = FONT.number(21 * u);
      ctx.fillText('MAX', bx + bw - 52 * u, ry + 46 * u);
    } else {
      ctx.fillStyle = game.route.stamps >= cost ? PALETTE.orange : PALETTE.inkSoft;
      ctx.font = FONT.number(24 * u);
      ctx.fillText(`✉ ${cost}`, bx + bw - 52 * u, ry + 46 * u);
    }
    ctx.textAlign = 'left';
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = FONT.body(18 * u);
  ctx.fillText('↑↓ choose · Enter buy · T take off again', W / 2, by + bh - 28 * u);
  ctx.textAlign = 'left';
}

export function drawEndScreen(ctx, game) {
  const { width: W, height: H } = game;
  const u = W / 1280;
  ctx.fillStyle = 'rgba(16,48,72,0.42)';
  ctx.fillRect(0, 0, W, H);
  const bw = 640 * u;
  const bh = 470 * u;
  const bx = W / 2 - bw / 2;
  const by = H / 2 - bh / 2;
  panel(ctx, bx, by, bw, bh, 20 * u);
  ctx.textAlign = 'center';
  ctx.fillStyle = game.endTitle.includes('Complete') ? PALETTE.green : PALETTE.red;
  ctx.font = FONT.number(44 * u);
  ctx.fillText(game.endTitle, W / 2, by + 74 * u);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = FONT.body(19 * u);
  ctx.fillText(game.endReason, W / 2, by + 110 * u);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = FONT.label(16 * u);
  ctx.fillText('FINAL SCORE', W / 2, by + 162 * u);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.number(72 * u);
  ctx.fillText(game.route.score.toLocaleString('en-US'), W / 2, by + 232 * u);

  const stats = [
    ['Deliveries', `${game.route.deliveries}/${game.route.stops.length}`],
    ['Landings', String(game.route.landings)],
    ['Best combo', `×${game.route.bestCombo.toFixed(1)}`],
    ['Distance flown', `${(game.plane.distanceFlown / 1000).toFixed(1)} km`],
  ];
  stats.forEach(([label, value], i) => {
    const sx = bx + 70 * u + (i % 2) * 300 * u;
    const sy = by + 292 * u + Math.floor(i / 2) * 62 * u;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = FONT.label(15 * u);
    ctx.fillText(label.toUpperCase(), sx, sy);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = FONT.number(30 * u);
    ctx.fillText(value, sx, sy + 36 * u);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.orange;
  ctx.beginPath();
  ctx.roundRect(W / 2 - 190 * u, by + bh - 72 * u, 380 * u, 52 * u, 14 * u);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = FONT.number(23 * u);
  ctx.fillText('PRESS R — NEW ROUTE', W / 2, by + bh - 38 * u);
  ctx.textAlign = 'left';
}

export function drawPauseScreen(ctx, game) {
  const { width: W, height: H } = game;
  const u = W / 1280;
  ctx.fillStyle = 'rgba(16,48,72,0.45)';
  ctx.fillRect(0, 0, W, H);
  const bw = 560 * u;
  const bh = 430 * u;
  const bx = W / 2 - bw / 2;
  const by = H / 2 - bh / 2;
  panel(ctx, bx, by, bw, bh, 20 * u);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.number(38 * u);
  ctx.fillText('Paused — how to fly', bx + 36 * u, by + 58 * u);
  const lines = [
    ['Roll / turn', '← → or A D (bank to turn)'],
    ['Pitch', '↑ climb · ↓ descend'],
    ['Throttle', 'Shift up · Ctrl down'],
    ['Gear / flaps', 'G / F — gear down to land'],
    ['Mouse', 'move to steer, wheel = throttle'],
    ['Goal', 'rings, landings, low pass — chain'],
    ['', 'them inside the combo clock'],
    ['Watch', 'fuel, hull, stall speed, storms'],
  ];
  lines.forEach(([key, value], i) => {
    const ry = by + 108 * u + i * 36 * u;
    ctx.fillStyle = PALETTE.teal;
    ctx.font = FONT.number(19 * u);
    ctx.fillText(key, bx + 36 * u, ry);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = FONT.body(19 * u);
    ctx.fillText(value, bx + 190 * u, ry);
  });
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = FONT.body(17 * u);
  ctx.fillText('P or Esc to resume · M mute · R restart route', bx + 36 * u, by + bh - 30 * u);
}
