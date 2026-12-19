// Chase-camera renderer: sky, sun, a projected heightfield of sea
// and islands, runway strips, towns, trees, the lighthouse, delivery
// rings, clouds and storm cells. Everything is drawn from the same
// world state the flight model flies through — no backdrop art.

import { PALETTE } from './config.js';
import { clamp, lerp, hash2, TAU } from './random.js';

// Camera sits behind and above the plane, looking past it; the world
// rolls gently against the bank so a turn reads in the horizon.
export function makeCamera(plane, width, height) {
  const back = 30;
  const camPitch = -0.17 - plane.pitch * 0.32;
  const cam = {
    x: plane.x - Math.sin(plane.heading) * back,
    y: plane.alt + 10.5,
    z: plane.z - Math.cos(plane.heading) * back,
    heading: plane.heading,
    pitch: camPitch,
    roll: plane.roll * 0.55,
    width,
    height,
    focal: height * 0.98,
    horizonY: height * 0.52,
  };
  const sh = Math.sin(cam.heading);
  const ch = Math.cos(cam.heading);
  const cp = Math.cos(cam.pitch);
  cam.forward = { x: sh * cp, y: Math.sin(cam.pitch), z: ch * cp };
  cam.right = { x: ch, y: 0, z: -sh };
  cam.up = {
    x: cam.forward.y * cam.right.z - cam.forward.z * cam.right.y,
    y: cam.forward.z * cam.right.x - cam.forward.x * cam.right.z,
    z: cam.forward.x * cam.right.y - cam.forward.y * cam.right.x,
  };
  cam.project = (x, y, z) => projectPoint(cam, x, y, z);
  return cam;
}

function projectPoint(cam, x, y, z) {
  const dx = x - cam.x;
  const dy = y - cam.y;
  const dz = z - cam.z;
  const depth = dx * cam.forward.x + dy * cam.forward.y + dz * cam.forward.z;
  if (depth < 6) return null;
  const cx = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
  const cy = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;
  let sx = (cx / depth) * cam.focal;
  let sy = -(cy / depth) * cam.focal;
  if (cam.roll !== 0) {
    const cos = Math.cos(cam.roll);
    const sin = Math.sin(cam.roll);
    const rx = sx * cos - sy * sin;
    const ry = sx * sin + sy * cos;
    sx = rx;
    sy = ry;
  }
  return { x: cam.width / 2 + sx, y: cam.horizonY + sy, depth, scale: cam.focal / depth };
}

export function drawSky(ctx, cam, time, stormy) {
  const grad = ctx.createLinearGradient(0, 0, 0, cam.height);
  if (stormy) {
    grad.addColorStop(0, '#5d7d99');
    grad.addColorStop(0.55, '#93aec2');
    grad.addColorStop(1, '#cfdde6');
  } else {
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.5, PALETTE.skyMid);
    grad.addColorStop(0.78, PALETTE.skyLow);
    grad.addColorStop(1, '#eaf9fd');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cam.width, cam.height);

  // Sun with a soft halo, fixed to the north-east sky.
  const sun = cam.project(cam.x + 2600, 1500, cam.z + 5200);
  if (sun && !stormy) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 190);
    halo.addColorStop(0, 'rgba(255,236,170,0.95)');
    halo.addColorStop(0.25, 'rgba(255,224,140,0.45)');
    halo.addColorStop(1, 'rgba(255,224,140,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 190, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 34, 0, TAU);
    ctx.fill();
  }
  void time;
}

// Ground grid aligned to the camera heading, rows spacing out with
// distance, each quad coloured by height: sea, shallows, sand,
// grass, forest, rock — fogged toward the horizon colour.
export function drawTerrain(ctx, cam, world, time) {
  const rows = [];
  let d = 24;
  while (d < 5600) {
    rows.push(d);
    d *= 1.16;
  }
  const cols = 49;
  const fx = Math.sin(cam.heading);
  const fz = Math.cos(cam.heading);
  const rx = Math.cos(cam.heading);
  const rz = -Math.sin(cam.heading);

  const grid = rows.map((dist) => {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const lat = (c / (cols - 1) - 0.5) * 2 * dist * 1.35;
      const wx = cam.x + fx * dist + rx * lat;
      const wz = cam.z + fz * dist + rz * lat;
      const h = world.heightAt(wx, wz);
      row.push({ wx, wz, h, p: cam.project(wx, Math.max(h, 0), wz) });
    }
    return row;
  });

  for (let r = grid.length - 2; r >= 0; r--) {
    for (let c = 0; c < cols - 1; c++) {
      const a = grid[r][c];
      const b = grid[r][c + 1];
      const e = grid[r + 1][c + 1];
      const f = grid[r + 1][c];
      if (!a.p || !b.p || !e.p || !f.p) continue;
      const h = (a.h + b.h + e.h + f.h) / 4;
      const colour = terrainColour(h, a, time, rows[r]);
      ctx.fillStyle = colour;
      ctx.strokeStyle = colour;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y);
      ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(e.p.x, e.p.y);
      ctx.lineTo(f.p.x, f.p.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}

function terrainColour(h, cell, time, dist) {
  const fog = clamp((dist - 1500) / 3800, 0, 0.82);
  let rgb;
  if (h <= 0.4) {
    // Sea: deep teal with deterministic sparkle cells that shimmer.
    const sparkle = hash2(Math.floor(cell.wx / 90), Math.floor(cell.wz / 90) + Math.floor(time * 1.4));
    rgb = sparkle > 0.86 ? [86, 196, 205] : [21, 128, 156];
    if (h > -2) rgb = [47, 168, 184];
  } else {
    // Smooth height ramp sand → grass → forest → rock, with a
    // per-cell shade wobble so big islands do not read as slabs.
    const stops = [
      [0.4, [242, 221, 174]],
      [7, [168, 205, 120]],
      [26, [105, 185, 106]],
      [62, [74, 158, 88]],
      [105, [61, 138, 82]],
      [150, [154, 143, 125]],
    ];
    rgb = stops[stops.length - 1][1];
    for (let i = 1; i < stops.length; i++) {
      if (h <= stops[i][0]) {
        const t = (h - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]);
        rgb = stops[i - 1][1].map((v, c) => lerp(v, stops[i][1][c], t));
        break;
      }
    }
    const shade = 0.94 + hash2(Math.floor(cell.wx / 130), Math.floor(cell.wz / 130)) * 0.11;
    rgb = rgb.map((v) => v * shade);
  }
  const fogRgb = [216, 240, 248];
  const mix = (i) => Math.round(lerp(rgb[i], fogRgb[i], fog));
  return `rgb(${mix(0)},${mix(1)},${mix(2)})`;
}

// Runway strip with threshold bars and centreline dashes, laid on the
// flattened pad the heightfield makes for it.
export function drawRunway(ctx, cam, runway, isTarget) {
  const { x, z, heading, length, width, elevation } = runway;
  const fx = Math.sin(heading);
  const fz = Math.cos(heading);
  const rx = Math.cos(heading);
  const rz = -Math.sin(heading);
  const corner = (along, across) =>
    cam.project(x + fx * along + rx * across, elevation + 0.6, z + fz * along + rz * across);
  const quad = (a1, c1, a2, c2, style) => {
    const p1 = corner(a1, c1);
    const p2 = corner(a1, c2);
    const p3 = corner(a2, c2);
    const p4 = corner(a2, c1);
    if (!p1 || !p2 || !p3 || !p4) return;
    ctx.fillStyle = style;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.lineTo(p4.x, p4.y);
    ctx.closePath();
    ctx.fill();
  };
  quad(-length / 2, -width / 2, length / 2, width / 2, isTarget ? '#4a5a68' : '#5b6b78');
  quad(-length / 2, -width / 2, length / 2, -width / 2 + 2.2, '#f4f1e6');
  quad(-length / 2, width / 2 - 2.2, length / 2, width / 2, '#f4f1e6');
  for (let i = -4; i <= 4; i++) {
    quad(i * 46 - 11, -1.6, i * 46 + 11, 1.6, '#ffffff');
  }
  for (const end of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      quad(end * (length / 2 - 16), i * 6 - 1.8, end * (length / 2 - 4), i * 6 + 1.8, '#ffffff');
    }
  }
  if (isTarget) {
    // Glidepath chevrons floating over the threshold you aim for.
    for (let i = 0; i < 3; i++) {
      const along = -length / 2 - 70 - i * 90;
      const p = cam.project(x + fx * along, elevation + 15 + i * 15, z + fz * along);
      if (!p) continue;
      const s = clamp(24 * p.scale, 6, 30);
      ctx.strokeStyle = 'rgba(242,118,46,0.9)';
      ctx.lineWidth = clamp(s * 0.22, 2, 6);
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y - s * 0.5);
      ctx.lineTo(p.x, p.y + s * 0.5);
      ctx.lineTo(p.x + s, p.y - s * 0.5);
      ctx.stroke();
    }
  }
}

export function drawTown(ctx, cam, world) {
  const items = [];
  for (const island of world.islands) {
    for (const house of island.houses) items.push({ kind: 'house', ...house });
    for (const tree of island.trees) items.push({ kind: 'tree', ...tree });
  }
  const drawn = [];
  for (const item of items) {
    const ground = Math.max(0, world.heightAt(item.x, item.z));
    const p = cam.project(item.x, ground, item.z);
    if (p && p.depth < 2600) drawn.push({ item, p, ground });
  }
  drawn.sort((a, b) => b.p.depth - a.p.depth);
  for (const { item, p, ground } of drawn) {
    if (item.kind === 'tree') drawTree(ctx, cam, item, ground, p);
    else drawHouse(ctx, cam, item, ground, p);
  }
}

function drawTree(ctx, cam, tree, ground, base) {
  const top = cam.project(tree.x + tree.lean * tree.h, ground + tree.h, tree.z);
  if (!top) return;
  const w = Math.max(1.5, tree.h * 0.34 * base.scale);
  ctx.fillStyle = '#2f7d4a';
  ctx.beginPath();
  ctx.moveTo(base.x - w, base.y);
  ctx.lineTo(top.x, top.y);
  ctx.lineTo(base.x + w, base.y);
  ctx.closePath();
  ctx.fill();
}

const HOUSE_WALLS = ['#fff3da', '#ffe3c2', '#e8f4f2', '#fde8e0', '#fff8e8'];
const HOUSE_ROOFS = ['#d96b43', '#0e7c86', '#b8543f', '#e08a3c', '#7a5c48'];

function drawHouse(ctx, cam, house, ground, base) {
  const top = cam.project(house.x, ground + house.h, house.z);
  if (!top) return;
  const w = Math.max(2, house.w * 0.5 * base.scale);
  const wallH = base.y - top.y;
  ctx.fillStyle = HOUSE_WALLS[Math.floor(house.hue * HOUSE_WALLS.length) % HOUSE_WALLS.length];
  ctx.fillRect(base.x - w, top.y, w * 2, wallH);
  ctx.fillStyle = HOUSE_ROOFS[Math.floor(house.roof * HOUSE_ROOFS.length) % HOUSE_ROOFS.length];
  ctx.beginPath();
  ctx.moveTo(base.x - w * 1.18, top.y);
  ctx.lineTo(base.x, top.y - wallH * 0.55);
  ctx.lineTo(base.x + w * 1.18, top.y);
  ctx.closePath();
  ctx.fill();
}

export function drawLighthouse(ctx, cam, world, time) {
  const lh = world.lighthouse;
  const ground = Math.max(0, world.heightAt(lh.x, lh.z));
  const base = cam.project(lh.x, ground, lh.z);
  const top = cam.project(lh.x, ground + lh.height, lh.z);
  if (!base || !top || base.depth > 4200) return;
  const w = Math.max(2.5, 7 * base.scale);
  const bands = 5;
  for (let i = 0; i < bands; i++) {
    const y1 = lerp(base.y, top.y, i / bands);
    const y2 = lerp(base.y, top.y, (i + 1) / bands);
    const w1 = w * (1 - i * 0.09);
    ctx.fillStyle = i % 2 ? '#f4f1e6' : '#d64541';
    ctx.fillRect(base.x - w1, y2, w1 * 2, y1 - y2 + 1);
  }
  ctx.fillStyle = '#14324a';
  ctx.fillRect(top.x - w * 0.7, top.y - w * 0.9, w * 1.4, w * 0.9);
  // Rotating beam: two translucent wedges sweeping the bay.
  const angle = time * 0.55 + lh.phase;
  for (const dir of [0, Math.PI]) {
    const tip = cam.project(
      lh.x + Math.sin(angle + dir) * 620,
      ground + lh.height - 26,
      lh.z + Math.cos(angle + dir) * 620,
    );
    if (!tip) continue;
    ctx.fillStyle = 'rgba(255,240,170,0.20)';
    ctx.beginPath();
    ctx.moveTo(top.x, top.y - w * 0.4);
    ctx.lineTo(tip.x, tip.y - 16 * tip.scale);
    ctx.lineTo(tip.x, tip.y + 16 * tip.scale);
    ctx.closePath();
    ctx.fill();
  }
}

// The parcel ring: a glowing hoop facing the route, pulsing, with a
// parcel glyph at its heart so the goal reads at thumbnail size.
export function drawRing(ctx, cam, stop, time, isCurrent) {
  const centre = cam.project(stop.x, stop.alt, stop.z);
  if (!centre) return;
  const radiusPx = stop.radius * centre.scale;
  if (radiusPx < 3) {
    ctx.fillStyle = PALETTE.orange;
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, 4, 0, TAU);
    ctx.fill();
    return;
  }
  const pulse = 1 + Math.sin(time * 3.2) * 0.045;
  const r = radiusPx * pulse;
  ctx.fillStyle = isCurrent ? 'rgba(242,118,46,0.13)' : 'rgba(23,162,176,0.10)';
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = isCurrent ? PALETTE.orange : PALETTE.tealBright;
  ctx.lineWidth = clamp(r * 0.09, 2.5, 13);
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, r, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,250,238,0.95)';
  ctx.lineWidth = clamp(r * 0.03, 1.2, 4);
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, r * 0.9, 0, TAU);
  ctx.stroke();
  // Parcel glyph.
  const s = clamp(r * 0.34, 5, 44);
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(centre.x - s / 2, centre.y - s / 2, s, s);
  ctx.fillStyle = '#a86f36';
  ctx.fillRect(centre.x - s / 2, centre.y - s * 0.09, s, s * 0.18);
  ctx.fillRect(centre.x - s * 0.09, centre.y - s / 2, s * 0.18, s);
  ctx.strokeStyle = 'rgba(20,50,74,0.55)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(centre.x - s / 2, centre.y - s / 2, s, s);
}

export function drawClouds(ctx, cam, world, time) {
  const drawn = [];
  for (const cloud of world.clouds) {
    const drift = ((time * 6 + cloud.phase * 40) % 900) - 450;
    const p = cam.project(cloud.x + drift, cloud.alt, cloud.z);
    if (p && p.depth < 5200) drawn.push({ cloud, p });
  }
  drawn.sort((a, b) => b.p.depth - a.p.depth);
  for (const { cloud, p } of drawn) {
    const w = cloud.size * p.scale;
    if (w < 6) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    for (let i = 0; i < cloud.puffs; i++) {
      const off = (i / (cloud.puffs - 1) - 0.5) * w * 1.5;
      const r = w * (0.34 - Math.abs(i / (cloud.puffs - 1) - 0.5) * 0.3);
      ctx.beginPath();
      ctx.ellipse(p.x + off, p.y + Math.sin(cloud.phase + i) * w * 0.06, r, r * 0.52, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(190,220,235,0.5)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + w * 0.14, w * 0.85, w * 0.2, 0, 0, TAU);
    ctx.fill();
  }
}

export function drawStorms(ctx, cam, world, time) {
  for (const storm of world.storms) {
    const base = cam.project(storm.x, 60, storm.z);
    const top = cam.project(storm.x, storm.top, storm.z);
    if (!base || !top || base.depth > 5200) continue;
    const w = storm.radius * base.scale;
    if (w < 8) continue;
    // Rain shaft.
    ctx.fillStyle = 'rgba(90,115,140,0.30)';
    ctx.beginPath();
    ctx.moveTo(top.x - w * 0.8, top.y + w * 0.25);
    ctx.lineTo(top.x + w * 0.8, top.y + w * 0.25);
    ctx.lineTo(base.x + w * 0.55, base.y);
    ctx.lineTo(base.x - w * 0.55, base.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,225,245,0.55)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 14; i++) {
      const fx = hash2(i * 7, Math.floor(time * 2.2) + i);
      const x = lerp(top.x - w * 0.7, top.x + w * 0.7, fx);
      const y = lerp(top.y + w * 0.3, base.y, hash2(i * 13, Math.floor(time * 3)));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - w * 0.03, y + w * 0.11);
      ctx.stroke();
    }
    // Dark anvil puffs.
    for (let i = 0; i < 6; i++) {
      const off = (i / 5 - 0.5) * w * 1.7;
      const r = w * (0.42 - Math.abs(i / 5 - 0.5) * 0.34);
      ctx.fillStyle = i % 2 ? 'rgba(74,92,112,0.92)' : 'rgba(96,116,138,0.92)';
      ctx.beginPath();
      ctx.ellipse(top.x + off, top.y + Math.sin(storm.phase + i * 1.7) * w * 0.07, r, r * 0.5, 0, 0, TAU);
      ctx.fill();
    }
    // Occasional lightning fork, deterministic in time.
    const flash = hash2(Math.floor(time * 1.6), Math.floor(storm.phase * 100));
    if (flash > 0.82) {
      ctx.strokeStyle = 'rgba(255,244,170,0.95)';
      ctx.lineWidth = Math.max(2, w * 0.02);
      ctx.beginPath();
      let lx = top.x + w * 0.15;
      let ly = top.y + w * 0.2;
      ctx.moveTo(lx, ly);
      for (let s = 0; s < 4; s++) {
        lx += (hash2(s, Math.floor(time * 1.6)) - 0.5) * w * 0.22;
        ly += (base.y - top.y) / 4.4;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
  }
}
