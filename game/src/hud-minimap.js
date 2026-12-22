// hud-minimap.js — the race HUD: lap counter, position, speedometer, item
// slot with roulette, coin count, drift charge meter, live standings and the
// minimap with every racer as a coloured dot on the circuit outline.

import { clampValue, formatRaceTime, ordinalPlace } from "./seeded-random.js";
import { itemById, drawItemIcon } from "./items.js";
import { roundRect } from "./render-karts.js";
import { driftTier } from "./physics-drift.js";

export function drawRaceHud(ctx, game, width, height) {
  const { race, track } = game;
  const player = race.player;
  drawLapAndPosition(ctx, race, player, track);
  drawSpeedometer(ctx, player, width, height);
  drawItemSlot(ctx, race, player, width, game.time);
  drawStandingsStrip(ctx, race, player);
  drawMinimap(ctx, track, race, width, height);
  if (player.drifting || player.boostTime > 0) drawDriftMeter(ctx, player, width, height);
  if (race.message && race.messageTime > 0) drawCenterMessage(ctx, race.message, width, height, race.messageTime);
  if (player.onShortcut) drawCenterMessage(ctx, track.def.shortcut.name + "!", width, height * 0.62, 1);
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(16,18,46,${alpha})`;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.35)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawLapAndPosition(ctx, race, player, track) {
  panel(ctx, 18, 16, 248, 96);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffd23f";
  ctx.font = "900 40px system-ui, sans-serif";
  ctx.fillText(ordinalPlace(player.place), 36, 48);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 19px system-ui, sans-serif";
  ctx.fillText("of 8 racers", 118, 50);
  ctx.font = "900 27px system-ui, sans-serif";
  ctx.fillStyle = "#4de3ff";
  const lap = clampValue(player.lap, 1, track.def.laps);
  ctx.fillText("LAP " + lap + " / " + track.def.laps, 36, 90);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 17px system-ui, sans-serif";
  ctx.fillText(formatRaceTime(race.time), 176, 90);
  if (race.mode === "trial" && race.bestLap) {
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillText("best " + formatRaceTime(race.bestLap), 176, 48);
  }
}

function drawSpeedometer(ctx, player, width, height) {
  const kmh = Math.round(player.speed / 52);
  panel(ctx, width - 196, height - 108, 178, 90);
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillStyle = player.boostTime > 0 ? "#4de3ff" : "#ffffff";
  ctx.font = "900 46px system-ui, sans-serif";
  ctx.fillText(String(kmh), width - 92, height - 72);
  ctx.fillStyle = "#ffd23f";
  ctx.font = "800 18px system-ui, sans-serif";
  ctx.fillText("km/h", width - 34, height - 58);
  // Speed bar.
  const frac = clampValue(player.speed / 15000, 0, 1);
  ctx.fillStyle = "rgba(255,255,255,.22)";
  roundRect(ctx, width - 178, height - 38, 142, 12, 6);
  ctx.fill();
  const grad = ctx.createLinearGradient(width - 178, 0, width - 36, 0);
  grad.addColorStop(0, "#80ed99");
  grad.addColorStop(0.65, "#ffd23f");
  grad.addColorStop(1, "#e63946");
  ctx.fillStyle = grad;
  roundRect(ctx, width - 178, height - 38, 142 * frac, 12, 6);
  ctx.fill();
  // Coins.
  panel(ctx, width - 196, height - 150, 104, 36, 0.72);
  ctx.fillStyle = "#ffd23f";
  ctx.beginPath(); ctx.arc(width - 166, height - 128, 11, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#b45309"; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 22px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("× " + player.coins, width - 148, height - 127);
}

function drawItemSlot(ctx, race, player, width, time) {
  const size = 104;
  const x = width - size - 22, y = 18;
  panel(ctx, x, y, size, size, 0.78);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (race.rouletteTime > 0) {
    const ids = ["comet", "seeker", "bubble", "storm", "ghost", "bomb"];
    const shown = itemById(ids[Math.floor(time * 14) % ids.length]);
    drawItemIcon(ctx, shown.icon, x + size / 2, y + size / 2 - 8, 58, shown.color);
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 14px system-ui, sans-serif";
    ctx.fillText("ITEM…", x + size / 2, y + size - 15);
  } else if (player.item) {
    const item = itemById(player.item);
    const pulse = 1 + Math.sin(time * 5) * 0.05;
    drawItemIcon(ctx, item.icon, x + size / 2, y + size / 2 - 10, 60 * pulse, item.color);
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 " + (item.name.length > 12 ? 10.5 : 13.5) + "px system-ui, sans-serif";
    ctx.fillText(item.name.toUpperCase(), x + size / 2, y + size - 15);
    ctx.fillStyle = "#ffd23f";
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.fillText("SPACE", x + size / 2, y + 13);
  } else {
    ctx.strokeStyle = "rgba(255,255,255,.35)";
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 7]);
    roundRect(ctx, x + 16, y + 14, size - 32, size - 40, 10);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(255,255,255,.75)";
    ctx.font = "800 13px system-ui, sans-serif";
    ctx.fillText("NO ITEM", x + size / 2, y + size - 15);
    ctx.font = "700 11.5px system-ui, sans-serif";
    ctx.fillText("hit a ? box", x + size / 2, y + size / 2 - 6);
  }
  if (player.shield) {
    ctx.fillStyle = "#4de3ff";
    ctx.font = "900 14px system-ui, sans-serif";
    ctx.fillText("🛡 SHIELD UP", x + size / 2, y + size + 16);
  }
}

function drawStandingsStrip(ctx, race, player) {
  const standings = [...race.racers].sort((a, b) => a.place - b.place);
  panel(ctx, 18, 124, 196, 8 * 27 + 14, 0.6);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  standings.forEach((racer, i) => {
    const y = 124 + 20 + i * 27;
    if (racer === player) {
      ctx.fillStyle = "rgba(255,210,63,.28)";
      roundRect(ctx, 24, y - 12, 184, 24, 8);
      ctx.fill();
    }
    ctx.fillStyle = racer.def.body;
    ctx.beginPath(); ctx.arc(42, y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = (racer === player ? "900" : "700") + " 16px system-ui, sans-serif";
    ctx.fillText((i + 1) + "  " + racer.def.name, 58, y);
    if (racer.finished) {
      ctx.fillStyle = "#80ed99";
      ctx.font = "800 12px system-ui, sans-serif";
      ctx.fillText("FINISH", 152, y);
    }
  });
}

export function drawMinimap(ctx, track, race, width, height) {
  const boxW = 196, boxH = 168;
  const x = 18, y = height - boxH - 18;
  panel(ctx, x, y, boxW, boxH, 0.66);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 13px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(track.def.name.toUpperCase(), x + 14, y + 17);
  const pad = 22, top = 32;
  const mapW = boxW - pad * 2, mapH = boxH - top - 16;
  const pointFor = (s) => {
    const frac = (((s % track.length) + track.length) % track.length) / track.length;
    const p = track.minimap[Math.floor(frac * track.minimap.length) % track.minimap.length];
    return { x: x + pad + p.x * mapW, y: y + top + p.y * mapH };
  };
  ctx.strokeStyle = "rgba(255,255,255,.9)";
  ctx.lineWidth = 7;
  ctx.lineJoin = "round";
  ctx.beginPath();
  track.minimap.forEach((p, i) => {
    const px = x + pad + p.x * mapW, py = y + top + p.y * mapH;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = "#3c3f58";
  ctx.lineWidth = 3.4;
  ctx.stroke();
  // Finish tick.
  const start = pointFor(0);
  ctx.fillStyle = "#ffd23f";
  ctx.fillRect(start.x - 5, start.y - 5, 10, 10);
  for (const racer of race.racers) {
    const p = pointFor(racer.s);
    const isPlayer = racer === race.player;
    ctx.fillStyle = racer.def.body;
    ctx.beginPath();
    ctx.arc(p.x, p.y, isPlayer ? 7.5 : 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isPlayer ? "#ffd23f" : "#ffffff";
    ctx.lineWidth = isPlayer ? 3 : 1.6;
    ctx.stroke();
  }
}

function drawDriftMeter(ctx, player, width, height) {
  const tier = driftTier(player);
  const w = 300, x = width / 2 - w / 2, y = height - 46;
  ctx.fillStyle = "rgba(16,18,46,.66)";
  roundRect(ctx, x, y, w, 26, 13);
  ctx.fill();
  const frac = player.boostTime > 0 ? clampValue(player.boostTime / 1.5, 0, 1) : clampValue(player.driftCharge / 1.9, 0, 1);
  const color = player.boostTime > 0 ? "#ff9f1c" : tier >= 2 ? "#ff4dff" : tier >= 1 ? "#4de3ff" : "#ffe66d";
  ctx.fillStyle = color;
  roundRect(ctx, x + 4, y + 4, (w - 8) * frac, 18, 9);
  ctx.fill();
  ctx.fillStyle = "#17182b";
  ctx.font = "900 14px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(player.boostTime > 0 ? "BOOST!" : tier >= 1 ? "RELEASE FOR MINI-TURBO!" : "DRIFTING…", width / 2, y + 13.5);
}

export function drawCenterMessage(ctx, text, width, height, alpha) {
  ctx.save();
  ctx.globalAlpha = clampValue(alpha, 0, 1);
  ctx.font = "900 54px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 10;
  ctx.strokeStyle = "rgba(16,18,46,.9)";
  ctx.strokeText(text, width / 2, height * 0.3);
  ctx.fillStyle = "#ffd23f";
  ctx.fillText(text, width / 2, height * 0.3);
  ctx.restore();
}

export function drawCountdownLights(ctx, countdown, width, height) {
  const stage = countdown > 2.2 ? 0 : countdown > 1.4 ? 1 : countdown > 0.6 ? 2 : 3;
  const cx = width / 2, cy = 66;
  ctx.fillStyle = "rgba(16,18,46,.82)";
  roundRect(ctx, cx - 128, cy - 46, 256, 92, 20);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.4)";
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const lit = stage > i;
    ctx.fillStyle = stage === 3 ? "#37d67a" : lit ? "#e63946" : "#3c3f58";
    ctx.beginPath();
    ctx.arc(cx - 72 + i * 72, cy - 8, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.5)";
    ctx.beginPath();
    ctx.arc(cx - 80 + i * 72, cy - 17, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 25px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(stage === 3 ? "GO!" : String(3 - stage), cx, cy + 32);
}
