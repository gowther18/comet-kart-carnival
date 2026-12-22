// render-road.js — the pseudo-3D road renderer: sky and backdrop, projected
// road strips with rumble edges and lane lines, the checkered finish line and
// gantry, item boxes, coins, boost pads, shortcut lanes and trackside decor.
// Everything is drawn from shapes; there are no image files in the game.

import { CAMERA_DEPTH, CAMERA_HEIGHT, DRAW_SEGMENTS, PLAYER_Z, ROAD_WIDTH, SEGMENT_LENGTH } from "./tracks.js";
import { clampValue, wrapDistance } from "./seeded-random.js";
import { drawKart, drawStar, roundRect } from "./render-karts.js";

export const ITEM_BOX_LANES = [-0.66, -0.33, 0, 0.33, 0.66];

function projectPoint(point, cameraX, cameraY, cameraZ, width, height) {
  point.camera.x = point.world.x - cameraX;
  point.camera.y = point.world.y - cameraY;
  point.camera.z = point.world.z - cameraZ;
  point.screen.scale = CAMERA_DEPTH / Math.max(1, point.camera.z);
  point.screen.x = Math.round(width / 2 + (point.screen.scale * point.camera.x * width) / 2);
  point.screen.y = Math.round(height / 2 - (point.screen.scale * point.camera.y * height) / 2);
  point.screen.w = Math.round((point.screen.scale * ROAD_WIDTH * width) / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

export function drawBackdrop(ctx, trackDef, skyOffset, time, width, height) {
  const horizon = height * 0.52;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, trackDef.skyTop);
  sky.addColorStop(1, trackDef.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizon + 2);
  ctx.fillStyle = trackDef.groundA;
  ctx.fillRect(0, horizon, width, height - horizon);

  const night = trackDef.decor === "crystal" || trackDef.decor === "pine";
  if (night) {
    ctx.fillStyle = "rgba(255,255,255,.9)";
    for (let i = 0; i < 130; i++) {
      const x = ((i * 197.3 - skyOffset * 22) % width + width) % width;
      const y = (i * 89.7) % (horizon * 0.82);
      const r = (i % 3) * 0.7 + 0.8 + Math.sin(time * 2 + i) * 0.3;
      ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2); ctx.fill();
    }
  }
  if (trackDef.decor === "pine") {
    // Aurora ribbons over the festival snow.
    for (let band = 0; band < 3; band++) {
      ctx.fillStyle = ["rgba(80,255,190,.28)", "rgba(120,200,255,.22)", "rgba(255,120,220,.16)"][band];
      ctx.beginPath();
      for (let x = 0; x <= width; x += 32) {
        const y = 52 + band * 34 + Math.sin(x / 190 + time * 0.5 + band * 1.7) * 26;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let x = width; x >= 0; x -= 32) {
        const y = 108 + band * 34 + Math.sin(x / 190 + time * 0.5 + band * 1.7) * 26;
        ctx.lineTo(x, y);
      }
      ctx.fill();
    }
  }
  // Sun, moon or ringed planet.
  const sunX = width * 0.78 - (skyOffset * 14) % (width * 0.4);
  const sunY = height * 0.17;
  if (trackDef.decor === "crystal") {
    ctx.fillStyle = "#f9c5d5";
    ctx.beginPath(); ctx.arc(sunX, sunY, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e5989b";
    ctx.beginPath(); ctx.arc(sunX - 16, sunY - 10, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,214,165,.95)";
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.ellipse(sunX, sunY + 8, 104, 24, -0.22, 0, Math.PI * 2); ctx.stroke();
  } else {
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 120);
    glow.addColorStop(0, trackDef.sun);
    glow.addColorStop(1, "rgba(255,243,176,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sunX, sunY, 120, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = trackDef.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, trackDef.decor === "pine" ? 34 : 46, 0, Math.PI * 2); ctx.fill();
  }
  if (trackDef.decor === "palm") {
    // The sea, glittering on the horizon.
    ctx.fillStyle = "#2ec4e6";
    ctx.fillRect(0, horizon - 42, width, 44);
    ctx.fillStyle = "rgba(255,255,255,.55)";
    for (let i = 0; i < 46; i++) {
      const x = ((i * 151.7 - skyOffset * 46) % width + width) % width;
      ctx.fillRect(x, horizon - 36 + (i % 5) * 8, 26, 2.4);
    }
  }
  // Two parallax ridge layers; mesas in the canyon, pines peaks in the snow.
  drawRidge(ctx, trackDef.far, horizon, skyOffset * 30, 74, width, trackDef.decor);
  drawRidge(ctx, trackDef.near, horizon + 4, skyOffset * 64, 46, width, trackDef.decor);
  // Drifting carnival clouds / dust puffs.
  ctx.fillStyle = night ? "rgba(200,180,255,.20)" : "rgba(255,255,255,.85)";
  for (let i = 0; i < 7; i++) {
    const x = ((i * 263.1 - skyOffset * 18 - time * 6) % (width + 260) + width + 260) % (width + 260) - 130;
    const y = 44 + (i % 4) * 42;
    ctx.beginPath();
    ctx.ellipse(x, y, 62, 19, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 42, y + 5, 44, 15, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 44, y + 6, 40, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRidge(ctx, color, baseY, offset, amp, width, decor) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (let x = 0; x <= width; x += 24) {
    const t = (x + offset) / 170;
    let y = baseY - amp * (0.45 + 0.55 * Math.abs(Math.sin(t) * 0.7 + Math.sin(t * 2.7) * 0.3));
    if (decor === "cactus") y = baseY - amp * (Math.floor(t) % 2 === 0 ? 0.92 : 0.4);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, baseY);
  ctx.closePath();
  ctx.fill();
  if (decor === "pine") {
    ctx.fillStyle = "rgba(255,255,255,.85)";
    for (let x = 12; x <= width; x += 96) {
      const t = (x + offset) / 170;
      const y = baseY - amp * (0.45 + 0.55 * Math.abs(Math.sin(t) * 0.7 + Math.sin(t * 2.7) * 0.3));
      ctx.beginPath();
      ctx.moveTo(x - 13, y + 15); ctx.lineTo(x, y - 2); ctx.lineTo(x + 13, y + 15);
      ctx.closePath(); ctx.fill();
    }
  }
}

// Project every visible segment, paint the road strips back to front, then
// paint decor, pickups, hazards and rival karts front-most last, clipped by
// the hill crest each segment sits behind.
export function renderRaceScene(ctx, game, width, height) {
  const { track, race, time } = game;
  const player = race.player;
  drawBackdrop(ctx, track.def, game.skyOffset, time, width, height);

  const baseSegment = track.segments[Math.floor(player.s / SEGMENT_LENGTH) % track.count];
  const basePercent = (player.s % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerSegment = track.segments[Math.floor((player.s + PLAYER_Z) / SEGMENT_LENGTH) % track.count];
  const playerPercent = ((player.s + PLAYER_Z) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;

  let maxY = height;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const drawn = [];
  for (let n = 0; n < DRAW_SEGMENTS; n++) {
    const segment = track.segments[(baseSegment.index + n) % track.count];
    const looped = segment.index < baseSegment.index;
    segment.fog = Math.pow(n / DRAW_SEGMENTS, 2) * 0.82;
    segment.clip = maxY;
    projectPoint(segment.p1, player.x * ROAD_WIDTH - x, playerY + CAMERA_HEIGHT,
      player.s - (looped ? track.length : 0), width, height);
    projectPoint(segment.p2, player.x * ROAD_WIDTH - x - dx, playerY + CAMERA_HEIGHT,
      player.s - (looped ? track.length : 0), width, height);
    x += dx;
    dx += segment.curve;
    if (segment.p1.camera.z <= CAMERA_DEPTH || segment.p2.screen.y >= segment.p1.screen.y || segment.p2.screen.y >= maxY) continue;
    drawRoadStrip(ctx, track.def, segment, width);
    drawn.push(segment);
    maxY = segment.p1.screen.y;
  }

  const bySegment = new Map();
  const queue = (s, draw) => {
    const index = Math.floor((((s % track.length) + track.length) % track.length) / SEGMENT_LENGTH) % track.count;
    if (!bySegment.has(index)) bySegment.set(index, []);
    bySegment.get(index).push(draw);
  };
  for (const racer of race.racers) {
    if (racer === player) continue;
    const dz = wrapDistance(racer.s - player.s, track.length);
    if (dz < -SEGMENT_LENGTH || dz > DRAW_SEGMENTS * SEGMENT_LENGTH) continue;
    queue(racer.s, (segment) => {
      const pos = screenPositionOnSegment(segment, racer.s, racer.x, width);
      const kartWidth = 560 * pos.scale * (width / 2);
      if (kartWidth < 7) return;
      drawKart(ctx, racer, pos.x, pos.y, kartWidth, time);
      if (kartWidth > 58) drawRivalNameTag(ctx, racer, pos.x, pos.y - kartWidth * 0.98, kartWidth);
      if (racer.boostTime > 0 && kartWidth > 40) game.particles.boostFlames(pos.x, pos.y - kartWidth * 0.08, kartWidth / 330);
    });
  }
  for (const hazard of race.hazards) {
    queue(hazard.s, (segment) => drawHazard(ctx, hazard, screenPositionOnSegment(segment, hazard.s, hazard.x, width), time));
  }
  for (const shot of race.projectiles) {
    queue(shot.s, (segment) => drawProjectile(ctx, shot, screenPositionOnSegment(segment, shot.s, shot.x, width), time));
  }
  for (let i = drawn.length - 1; i >= 0; i--) {
    const segment = drawn[i];
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, segment.clip);
    ctx.clip();
    if (segment.decor) drawTracksideDecor(ctx, track.def, segment, time);
    if (segment.itemRow) drawItemBoxRow(ctx, game, segment, time);
    if (segment.coinLane !== null && !race.collectedCoins.has(segment.index)) {
      drawCoin(ctx, screenPositionOnSegment(segment, segment.index * SEGMENT_LENGTH + 100, segment.coinLane, width), time);
    }
    const jobs = bySegment.get(segment.index) || [];
    for (const job of jobs) job(segment);
    if (segment.index === 0) drawFinishGantry(ctx, track.def, segment, width);
    if (segment.fog > 0.03) {
      ctx.fillStyle = hexWithAlpha(track.def.fog, segment.fog * 0.55);
      ctx.fillRect(0, segment.p2.screen.y, width, segment.p1.screen.y - segment.p2.screen.y);
    }
    ctx.restore();
  }
  return { baseSegment, playerY };
}

function screenPositionOnSegment(segment, s, laneX, width) {
  const frac = clampValue(((s % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH / SEGMENT_LENGTH, 0, 1);
  const p1 = segment.p1.screen, p2 = segment.p2.screen;
  const centerX = p1.x + (p2.x - p1.x) * frac;
  const roadHalf = p1.w + (p2.w - p1.w) * frac;
  const scale = p1.scale + (p2.scale - p1.scale) * frac;
  return {
    x: centerX + laneX * roadHalf,
    y: p1.y + (p2.y - p1.y) * frac,
    scale, roadHalf, centerX,
  };
}

function drawRoadStrip(ctx, def, segment, width) {
  const p1 = segment.p1.screen, p2 = segment.p2.screen;
  const alt = Math.floor(segment.index / 3) % 2 === 0;
  ctx.fillStyle = alt ? def.groundA : def.groundB;
  ctx.fillRect(0, p2.y, width, p1.y - p2.y);
  const rumble1 = p1.w * 0.14, rumble2 = p2.w * 0.14;
  polygon(ctx, p1.x - p1.w - rumble1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - rumble2, p2.y, alt ? def.rumbleA : def.rumbleB);
  polygon(ctx, p1.x + p1.w + rumble1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + rumble2, p2.y, alt ? def.rumbleA : def.rumbleB);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, alt ? def.roadA : def.roadB);
  // Shortcut lane: a glowing side ribbon you can steal time on.
  if (segment.shortcutSide !== 0) {
    const side = segment.shortcutSide;
    polygon(ctx,
      p1.x + side * p1.w * 1.14, p1.y, p1.x + side * p1.w * 2.0, p1.y,
      p2.x + side * p2.w * 2.0, p2.y, p2.x + side * p2.w * 1.14, p2.y,
      alt ? "rgba(255,210,63,.85)" : "rgba(255,158,44,.85)");
    if (segment.index % 6 === 0) {
      ctx.fillStyle = "rgba(23,24,43,.8)";
      const cx = p1.x + side * p1.w * 1.57;
      const s = Math.max(2, p1.w * 0.09);
      ctx.beginPath();
      ctx.moveTo(cx - s, p1.y); ctx.lineTo(cx + s, p1.y); ctx.lineTo(cx, p1.y - s * 1.6);
      ctx.closePath(); ctx.fill();
    }
  }
  if (alt) {
    const lane1 = p1.w * 0.025, lane2 = p2.w * 0.025;
    for (const laneX of [-0.34, 0.34]) {
      polygon(ctx,
        p1.x + laneX * p1.w - lane1, p1.y, p1.x + laneX * p1.w + lane1, p1.y,
        p2.x + laneX * p2.w + lane2, p2.y, p2.x + laneX * p2.w - lane2, p2.y, def.lane);
    }
  }
  if (segment.boostLane !== null && segment.boostLane !== undefined) {
    drawBoostPad(ctx, segment);
  }
  if (segment.index === 0) drawFinishLine(ctx, segment);
}

function drawBoostPad(ctx, segment) {
  const p1 = segment.p1.screen, p2 = segment.p2.screen;
  const lane = segment.boostLane;
  const grad = ctx.createLinearGradient(0, p2.y, 0, p1.y);
  grad.addColorStop(0, "#4de3ff");
  grad.addColorStop(1, "#2563eb");
  polygon(ctx,
    p1.x + (lane - 0.3) * p1.w, p1.y, p1.x + (lane + 0.3) * p1.w, p1.y,
    p2.x + (lane + 0.3) * p2.w, p2.y, p2.x + (lane - 0.3) * p2.w, p2.y, grad);
  ctx.fillStyle = "rgba(255,255,255,.95)";
  const cx = p1.x + lane * p1.w;
  const s = Math.max(3, p1.w * 0.16);
  ctx.beginPath();
  ctx.moveTo(cx - s, p1.y - 2); ctx.lineTo(cx, p1.y - s * 0.9); ctx.lineTo(cx + s, p1.y - 2);
  ctx.lineTo(cx + s * 0.55, p1.y - 2); ctx.lineTo(cx, p1.y - s * 0.45); ctx.lineTo(cx - s * 0.55, p1.y - 2);
  ctx.closePath(); ctx.fill();
}

function drawFinishLine(ctx, segment) {
  const p1 = segment.p1.screen, p2 = segment.p2.screen;
  const rows = 2, cols = 10;
  for (let r = 0; r < rows; r++) {
    const yA = p2.y + ((p1.y - p2.y) * r) / rows;
    const yB = p2.y + ((p1.y - p2.y) * (r + 1)) / rows;
    const xA = p2.x + ((p1.x - p2.x) * r) / rows;
    const xB = p2.x + ((p1.x - p2.x) * (r + 1)) / rows;
    const wA = p2.w + ((p1.w - p2.w) * r) / rows;
    const wB = p2.w + ((p1.w - p2.w) * (r + 1)) / rows;
    for (let c = 0; c < cols; c++) {
      const f0 = -1 + (c * 2) / cols, f1 = -1 + ((c + 1) * 2) / cols;
      polygon(ctx, xB + f0 * wB, yB, xB + f1 * wB, yB, xA + f1 * wA, yA, xA + f0 * wA, yA,
        (r + c) % 2 === 0 ? "#111827" : "#ffffff");
    }
  }
}

function drawFinishGantry(ctx, def, segment, width) {
  const p = segment.p1.screen;
  if (p.w < 60) return;
  const pillarW = Math.max(6, p.w * 0.07);
  const topY = p.y - p.w * 0.92;
  for (const side of [-1, 1]) {
    const x = p.x + side * p.w * 1.18;
    ctx.fillStyle = "#23233d";
    ctx.fillRect(x - pillarW / 2, topY, pillarW, p.y - topY);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? "#ffffff" : def.accent;
      ctx.fillRect(x - pillarW / 2, topY + ((p.y - topY) * i) / 5, pillarW, (p.y - topY) / 10);
    }
  }
  const bannerH = Math.max(18, p.w * 0.2);
  ctx.fillStyle = "#17182b";
  roundRect(ctx, p.x - p.w * 1.18, topY - bannerH, p.w * 2.36, bannerH, 8);
  ctx.fill();
  // Checker trim along the banner.
  const cell = bannerH / 2;
  for (let i = 0; i * cell < p.w * 2.36; i++) {
    ctx.fillStyle = i % 2 ? "#ffffff" : "#111827";
    ctx.fillRect(p.x - p.w * 1.18 + i * cell, topY - bannerH, cell, cell * 0.55);
  }
  ctx.fillStyle = "#ffd23f";
  ctx.font = `900 ${Math.max(13, bannerH * 0.52)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("★ FINISH ★", p.x, topY - bannerH * 0.34);
  void width;
}

function drawItemBoxRow(ctx, game, segment, time) {
  ITEM_BOX_LANES.forEach((lane, laneIndex) => {
    const key = segment.index + ":" + laneIndex;
    if ((game.race.boxRespawn.get(key) || 0) > game.race.time) return;
    const pos = screenPositionOnSegment(segment, segment.index * SEGMENT_LENGTH + 100, lane, 1280);
    const size = 190 * pos.scale * 640;
    if (size < 5) return;
    const bob = Math.sin(time * 3.4 + laneIndex * 1.3 + segment.index) * size * 0.14;
    drawItemBox(ctx, pos.x, pos.y - size * 0.85 + bob, size, time + laneIndex);
  });
}

export function drawItemBox(ctx, x, y, size, time) {
  const spin = Math.abs(Math.cos(time * 2.6));
  const w = size * (0.35 + spin * 0.65);
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = "rgba(77,227,255,.95)";
  ctx.shadowBlur = size * 0.45;
  const grad = ctx.createLinearGradient(-w / 2, -size / 2, w / 2, size / 2);
  grad.addColorStop(0, "#a5f3fc");
  grad.addColorStop(0.5, "#22d3ee");
  grad.addColorStop(1, "#2563eb");
  ctx.fillStyle = grad;
  roundRect(ctx, -w / 2, -size / 2, w, size, size * 0.16);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = Math.max(1.5, size * 0.06);
  ctx.stroke();
  ctx.fillStyle = "#fff7ae";
  drawStar(ctx, 0, 0, size * 0.3);
  ctx.restore();
}

function drawCoin(ctx, pos, time) {
  const size = 120 * pos.scale * 640;
  if (size < 4) return;
  const squash = Math.abs(Math.cos(time * 4 + pos.x * 0.01));
  ctx.save();
  ctx.translate(pos.x, pos.y - size * 0.75);
  ctx.fillStyle = "#ffd23f";
  ctx.strokeStyle = "#b45309";
  ctx.lineWidth = Math.max(1, size * 0.07);
  ctx.beginPath();
  ctx.ellipse(0, 0, Math.max(1.5, size * 0.42 * squash), size * 0.5, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#fff3b0";
  ctx.beginPath();
  ctx.ellipse(0, 0, Math.max(1, size * 0.24 * squash), size * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHazard(ctx, hazard, pos, time) {
  const size = 300 * pos.scale * 640;
  if (size < 5) return;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  if (hazard.type === "oil") {
    ctx.fillStyle = "rgba(20,16,48,.88)";
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.52, size * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(140,120,255,.65)";
    ctx.beginPath();
    ctx.ellipse(-size * 0.16, -size * 0.04, size * 0.2, size * 0.06, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "#e63946";
    ctx.strokeStyle = "#6a040f";
    ctx.lineWidth = Math.max(1.5, size * 0.05);
    ctx.beginPath(); ctx.arc(0, -size * 0.3, size * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffd23f";
    drawStar(ctx, 0, -size * 0.3, size * 0.16);
    if (Math.sin(time * 10) > 0.4) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(size * 0.18, -size * 0.62, size * 0.07, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawProjectile(ctx, shot, pos, time) {
  const size = 240 * pos.scale * 640;
  if (size < 5) return;
  ctx.save();
  ctx.translate(pos.x, pos.y - size * 0.55 + Math.sin(time * 9) * size * 0.06);
  ctx.rotate(time * 11);
  ctx.fillStyle = shot.type === "bomb" ? "#e63946" : "#c77dff";
  for (let i = 0; i < 8; i++) {
    ctx.save(); ctx.rotate((i / 8) * Math.PI * 2);
    ctx.fillRect(-size * 0.09, -size * 0.5, size * 0.18, size * 0.26);
    ctx.restore();
  }
  ctx.beginPath(); ctx.arc(0, 0, size * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(0, 0, size * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawRivalNameTag(ctx, racer, x, y, kartWidth) {
  const label = racer.place + " " + racer.def.name;
  ctx.font = `800 ${clampValue(kartWidth * 0.14, 11, 21)}px system-ui, sans-serif`;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = "rgba(16,18,46,.72)";
  roundRect(ctx, x - w / 2, y - 13, w, 24, 12);
  ctx.fill();
  ctx.fillStyle = racer.def.accent;
  ctx.beginPath(); ctx.arc(x - w / 2 + 11, y - 1, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + 5, y);
}

function hexWithAlpha(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${clampValue(alpha, 0, 1)})`;
}

function drawTracksideDecor(ctx, def, segment, time) {
  const decor = segment.decor;
  const p = segment.p1.screen;
  const x = p.x + decor.side * decor.offset * p.w;
  const scale = p.scale * 640;
  const size = 620 * scale;
  if (size < 6 || x < -260 || x > 1540) return;
  ctx.save();
  ctx.translate(x, p.y);
  if (decor.type === "palm") drawPalmTree(ctx, size, segment.index);
  else if (decor.type === "crystal") drawCrystalCluster(ctx, size, segment.index, time);
  else if (decor.type === "cactus") drawCactus(ctx, size, segment.index);
  else if (decor.type === "pine") drawSnowPine(ctx, size, segment.index);
  else if (decor.type === "flag") drawCarnivalFlag(ctx, size, def, segment.index, time);
  else if (decor.type === "billboard") drawTrackBillboard(ctx, size, def, decor.side);
  else if (decor.type === "grandstand") drawGrandstand(ctx, size, def, segment.index);
  ctx.restore();
}

function drawPalmTree(ctx, size, seed) {
  ctx.strokeStyle = "#8a5a33";
  ctx.lineWidth = Math.max(2, size * 0.055);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(size * 0.1, -size * 0.5, size * 0.22, -size * 0.86);
  ctx.stroke();
  ctx.strokeStyle = "#1f9d55";
  ctx.lineWidth = Math.max(2, size * 0.045);
  for (let i = 0; i < 7; i++) {
    const angle = Math.PI * (0.08 + i * 0.14) + (seed % 5) * 0.03;
    ctx.beginPath();
    ctx.moveTo(size * 0.22, -size * 0.86);
    ctx.quadraticCurveTo(
      size * 0.22 + Math.cos(angle) * size * 0.34, -size * 0.86 - Math.sin(angle) * size * 0.3,
      size * 0.22 + Math.cos(angle) * size * 0.55, -size * 0.86 - Math.sin(angle) * size * 0.3 + size * 0.2);
    ctx.stroke();
  }
  ctx.fillStyle = "#6b4226";
  ctx.beginPath(); ctx.arc(size * 0.16, -size * 0.8, size * 0.05, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(size * 0.28, -size * 0.79, size * 0.045, 0, Math.PI * 2); ctx.fill();
}

function drawCrystalCluster(ctx, size, seed, time) {
  const colors = ["#4de3ff", "#c77dff", "#ff4dff"];
  for (let i = 0; i < 3; i++) {
    const h = size * (0.85 - i * 0.22);
    const w = size * 0.17;
    const ox = (i - 1) * size * 0.2;
    ctx.fillStyle = colors[(seed + i) % 3];
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.moveTo(ox - w, 0); ctx.lineTo(ox, -h); ctx.lineTo(ox + w, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.beginPath();
    ctx.moveTo(ox, -h); ctx.lineTo(ox + w, 0); ctx.lineTo(ox, 0);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (Math.sin(time * 3 + seed) > 0.72) {
    ctx.fillStyle = "#ffffff";
    drawStar(ctx, size * 0.1, -size * 0.72, size * 0.07);
  }
}

function drawCactus(ctx, size, seed) {
  ctx.fillStyle = "#2e7d4f";
  ctx.strokeStyle = "#1d5c39";
  ctx.lineWidth = Math.max(1.5, size * 0.03);
  roundRect(ctx, -size * 0.11, -size * 0.92, size * 0.22, size * 0.92, size * 0.11);
  ctx.fill(); ctx.stroke();
  for (const side of [-1, 1]) {
    const armY = -size * (0.52 + ((seed + (side > 0 ? 3 : 0)) % 4) * 0.07);
    ctx.beginPath();
    ctx.moveTo(side * size * 0.1, armY);
    ctx.lineTo(side * size * 0.3, armY);
    ctx.lineTo(side * size * 0.3, armY - size * 0.3);
    ctx.lineWidth = Math.max(3, size * 0.13);
    ctx.strokeStyle = "#2e7d4f";
    ctx.lineCap = "round";
    ctx.stroke();
  }
  ctx.fillStyle = "#ff8fab";
  ctx.beginPath(); ctx.arc(0, -size * 0.96, size * 0.07, 0, Math.PI * 2); ctx.fill();
}

function drawSnowPine(ctx, size, seed) {
  ctx.fillStyle = "#6b4226";
  ctx.fillRect(-size * 0.045, -size * 0.18, size * 0.09, size * 0.18);
  for (let tier = 0; tier < 3; tier++) {
    const w = size * (0.52 - tier * 0.13);
    const y = -size * (0.12 + tier * 0.27);
    ctx.fillStyle = tier % 2 ? "#1d6f5c" : "#175c4c";
    ctx.beginPath();
    ctx.moveTo(-w, y); ctx.lineTo(0, y - size * 0.42); ctx.lineTo(w, y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.9)";
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, y - size * 0.24); ctx.lineTo(0, y - size * 0.42); ctx.lineTo(w * 0.42, y - size * 0.24);
    ctx.quadraticCurveTo(0, y - size * 0.13, -w * 0.42, y - size * 0.24);
    ctx.fill();
  }
  // Festival lanterns strung on the branches.
  const colors = ["#ff4d8d", "#ffd23f", "#4de3ff"];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = colors[(seed + i) % 3];
    ctx.beginPath();
    ctx.arc((i - 1.5) * size * 0.16, -size * (0.34 + (i % 2) * 0.18), Math.max(1.5, size * 0.035), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCarnivalFlag(ctx, size, def, seed, time) {
  ctx.strokeStyle = "#3c3f58";
  ctx.lineWidth = Math.max(2, size * 0.035);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -size * 0.95); ctx.stroke();
  const wave = Math.sin(time * 6 + seed) * size * 0.05;
  ctx.fillStyle = [def.accent, "#ffd23f", "#4de3ff", "#ff4d8d"][seed % 4];
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.95);
  ctx.quadraticCurveTo(size * 0.3, -size * 0.9 + wave, size * 0.58, -size * 0.82 + wave);
  ctx.quadraticCurveTo(size * 0.3, -size * 0.72 + wave, 0, -size * 0.68);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffffff";
  drawStar(ctx, size * 0.24, -size * 0.82 + wave * 0.7, size * 0.08);
}

function drawTrackBillboard(ctx, size, def, side) {
  const w = size * 1.25, h = size * 0.52;
  ctx.fillStyle = "#3c3f58";
  ctx.fillRect(-size * 0.05, -size * 0.42, size * 0.1, size * 0.42);
  ctx.fillStyle = "#17182b";
  roundRect(ctx, -w / 2, -size * 0.42 - h, w, h, size * 0.06);
  ctx.fill();
  ctx.strokeStyle = def.accent;
  ctx.lineWidth = Math.max(2, size * 0.035);
  ctx.stroke();
  ctx.fillStyle = "#ffd23f";
  ctx.font = `900 ${Math.max(9, size * 0.17)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(def.name.toUpperCase(), 0, -size * 0.42 - h * 0.62);
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 ${Math.max(7, size * 0.1)}px system-ui, sans-serif`;
  ctx.fillText(side < 0 ? "COMET KART CARNIVAL" : "DRIFT • BOOST • WIN", 0, -size * 0.42 - h * 0.28);
}

function drawGrandstand(ctx, size, def, seed) {
  const w = size * 1.7, h = size * 0.78;
  ctx.fillStyle = "#2b2d4a";
  roundRect(ctx, -w / 2, -h, w, h, size * 0.05);
  ctx.fill();
  // Crowd: rows of coloured dots that bob as karts pass.
  const colors = ["#ff8fab", "#ffd23f", "#4de3ff", "#80ed99", "#ffffff", "#c77dff"];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 12; col++) {
      ctx.fillStyle = colors[(seed + row * 3 + col) % colors.length];
      ctx.beginPath();
      ctx.arc(-w / 2 + (col + 0.5) * (w / 12), -h + (row + 0.7) * (h / 5), Math.max(1.4, size * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = def.accent;
  ctx.beginPath();
  ctx.moveTo(-w * 0.56, -h);
  ctx.lineTo(0, -h - size * 0.3);
  ctx.lineTo(w * 0.56, -h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${Math.max(8, size * 0.13)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("★ CARNIVAL ★", 0, -h - size * 0.09);
}
