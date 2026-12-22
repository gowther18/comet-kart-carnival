// menus.js — title screen, racer and track select, pause, results podium,
// cup standings and the how-to-play panel. Menus draw over the live 3D scene
// and register clickable buttons the main loop dispatches.

import { TRACK_CATALOG, buildTrack } from "./tracks.js";
import { RACER_ROSTER } from "./racers.js";
import { ITEM_CATALOG, drawItemIcon } from "./items.js";
import { drawKart, drawStar, roundRect } from "./render-karts.js";
import { CONTROL_HELP_LINES } from "./input-controls.js";
import { cupStandings, trophyForPlace } from "./championship.js";
import { formatRaceTime, ordinalPlace } from "./seeded-random.js";

const trackCache = new Map();
function cachedTrack(index) {
  if (!trackCache.has(index)) trackCache.set(index, buildTrack(TRACK_CATALOG[index]));
  return trackCache.get(index);
}

export function previewRacer(def, slot) {
  return {
    def, gridSlot: slot, speed: 0, steerVisual: 0, drifting: false, driftDirection: 0,
    boostTime: 0, shield: false, spinTime: 0, spinAngle: 0, ghostTime: 0,
    giantTime: 0, shrinkTime: 0,
  };
}

function addButton(game, x, y, w, h, label, action, primary = false) {
  game.buttons.push({ x, y, w, h, label, action });
  const mouse = game.input.mouse;
  const hover = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  const ctx = game.ctx;
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  if (primary || hover) { grad.addColorStop(0, "#ffd23f"); grad.addColorStop(1, "#ff9f1c"); }
  else { grad.addColorStop(0, "rgba(38,42,84,.94)"); grad.addColorStop(1, "rgba(22,25,58,.94)"); }
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = hover ? "#ffffff" : "rgba(255,255,255,.45)";
  ctx.lineWidth = hover ? 3.5 : 2;
  ctx.stroke();
  ctx.fillStyle = primary || hover ? "#17182b" : "#ffffff";
  ctx.font = "900 21px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
}

function titleText(ctx, text, x, y, size, fill) {
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = size / 7;
  ctx.strokeStyle = "rgba(16,18,46,.92)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

export function drawTitleScreen(game, width, height) {
  const ctx = game.ctx;
  ctx.fillStyle = "rgba(13,15,40,.34)";
  ctx.fillRect(0, 0, width, height);
  // Carnival bunting across the top.
  const colors = ["#ff4d8d", "#ffd23f", "#4de3ff", "#80ed99", "#c77dff"];
  for (let i = 0; i < 26; i++) {
    const x = (i / 25) * width;
    const y = 16 + Math.sin((i / 25) * Math.PI) * 26;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(x - 17, y); ctx.lineTo(x + 17, y); ctx.lineTo(x, y + 34);
    ctx.closePath(); ctx.fill();
  }
  titleText(ctx, "COMET KART", width / 2, 104, 92, "#ffd23f");
  titleText(ctx, "CARNIVAL", width / 2, 182, 92, "#4de3ff");
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 24px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("4 TRACKS  •  8 RACERS  •  10 ITEMS  •  DRIFT BOOSTS  •  4-RACE CUP", width / 2, 240);

  const bx = 56;
  addButton(game, bx, 272, 430, 56, "🏆  GRAND PRIX CUP — 4 RACES", "mode-cup", true);
  addButton(game, bx, 340, 430, 52, "🏁  SINGLE RACE", "mode-single");
  addButton(game, bx, 404, 430, 52, "⏱  TIME TRIAL", "mode-trial");
  addButton(game, bx, 468, 430, 52, "★  HOW TO PLAY + ITEMS", "help");

  // Track cards along the bottom, each with its real circuit outline.
  TRACK_CATALOG.forEach((def, i) => {
    const x = 44 + i * 306, y = 548, w = 282, h = 138;
    ctx.fillStyle = "rgba(16,18,46,.82)";
    roundRect(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 3;
    ctx.stroke();
    drawTrackOutline(ctx, cachedTrack(i), x + 16, y + 34, 104, 88, def.accent);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 " + (def.name.length > 13 ? 17 : 21) + "px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(def.name, x + 132, y + 34);
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillStyle = "#ffd23f";
    ctx.fillText(def.difficulty + " • " + def.laps + " laps", x + 132, y + 60);
    ctx.fillStyle = "rgba(255,255,255,.85)";
    ctx.font = "600 13.5px system-ui, sans-serif";
    wrapText(ctx, def.tagline, x + 132, y + 84, 138, 17);
  });
  ctx.fillStyle = "rgba(255,255,255,.9)";
  ctx.font = "700 16px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textAlign = "left";
  ctx.fillText("Enter: Grand Prix  •  Shift drift  •  Space item", 56, 532);
  ctx.textAlign = "center";
}

export function drawTrackOutline(ctx, track, x, y, w, h, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.beginPath();
  track.minimap.forEach((p, i) => {
    const px = x + p.x * w, py = y + p.y * h;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  const start = track.minimap[0];
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x + start.x * w - 4, y + start.y * h - 4, 8, 8);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "", yy = y;
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
}

export function drawRacerSelect(game, width, height) {
  const ctx = game.ctx;
  ctx.fillStyle = "rgba(13,15,40,.55)";
  ctx.fillRect(0, 0, width, height);
  titleText(ctx, "CHOOSE YOUR RACER", width / 2, 58, 52, "#ffd23f");
  RACER_ROSTER.forEach((def, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 52 + col * 300, y = 104 + row * 252, w = 278, h = 232;
    const selected = game.racerIndex === i;
    game.buttons.push({ x, y, w, h, label: def.name, action: "racer-" + i });
    ctx.fillStyle = selected ? "rgba(255,210,63,.92)" : "rgba(16,18,46,.86)";
    roundRect(ctx, x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = selected ? "#ffffff" : def.body;
    ctx.lineWidth = selected ? 4.5 : 3;
    ctx.stroke();
    drawKart(ctx, previewRacer(def, i), x + w / 2, y + 128, 168, game.time);
    ctx.fillStyle = selected ? "#17182b" : "#ffffff";
    ctx.font = "900 25px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(def.name + " the " + def.species, x + w / 2, y + 152);
    const stats = [["SPD", def.speed], ["ACC", def.accel], ["HND", def.handling], ["WGT", def.weight]];
    stats.forEach(([label, value], s) => {
      const sx = x + 18 + s * 64, sy = y + 182;
      ctx.font = "800 12px system-ui, sans-serif";
      ctx.fillStyle = selected ? "#17182b" : "rgba(255,255,255,.8)";
      ctx.fillText(label, sx + 24, sy);
      for (let pip = 0; pip < 5; pip++) {
        ctx.fillStyle = pip < value ? def.body : "rgba(120,124,160,.4)";
        roundRect(ctx, sx + pip * 10, sy + 12, 8, 12, 3);
        ctx.fill();
      }
    });
    ctx.font = "600 13px system-ui, sans-serif";
    ctx.fillStyle = selected ? "#3c3f58" : "rgba(255,255,255,.75)";
    ctx.fillText(def.blurb, x + w / 2, y + 218);
  });
  addButton(game, width / 2 - 330, 626, 300, 56, "← BACK", "back-title");
  addButton(game, width / 2 + 30, 626, 300, 56, game.mode === "cup" ? "START THE CUP →" : "CHOOSE TRACK →", "racer-confirm", true);
}

export function drawTrackSelect(game, width, height) {
  const ctx = game.ctx;
  ctx.fillStyle = "rgba(13,15,40,.55)";
  ctx.fillRect(0, 0, width, height);
  titleText(ctx, "CHOOSE YOUR TRACK", width / 2, 58, 52, "#4de3ff");
  TRACK_CATALOG.forEach((def, i) => {
    const x = 44 + i * 306, y = 112, w = 282, h = 420;
    const selected = game.trackIndex === i;
    game.buttons.push({ x, y, w, h, label: def.name, action: "track-" + i });
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, def.skyTop);
    grad.addColorStop(1, def.skyBottom);
    ctx.fillStyle = grad;
    roundRect(ctx, x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = selected ? "#ffd23f" : "rgba(255,255,255,.5)";
    ctx.lineWidth = selected ? 5 : 2.5;
    ctx.stroke();
    ctx.fillStyle = "rgba(16,18,46,.55)";
    roundRect(ctx, x + 14, y + 14, w - 28, 196, 14);
    ctx.fill();
    drawTrackOutline(ctx, cachedTrack(i), x + 34, y + 28, w - 68, 168, "#ffffff");
    ctx.fillStyle = "#17182b";
    ctx.font = "900 27px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(def.name, x + w / 2, y + 244);
    ctx.font = "800 17px system-ui, sans-serif";
    ctx.fillText(def.difficulty + "  •  " + def.laps + " laps  •  8 racers", x + w / 2, y + 276);
    ctx.font = "600 15.5px system-ui, sans-serif";
    ctx.textAlign = "left";
    wrapText(ctx, def.tagline, x + 24, y + 312, w - 48, 21);
    ctx.font = "800 15px system-ui, sans-serif";
    ctx.fillText("★ Shortcut: " + def.shortcut.name, x + 24, y + 382);
    if (selected) {
      ctx.fillStyle = "#ffd23f";
      drawStar(ctx, x + w - 34, y + 36, 20);
    }
  });
  addButton(game, width / 2 - 330, 572, 300, 56, "← RACERS", "back-racer");
  addButton(game, width / 2 + 30, 572, 300, 56, "🏁 START RACE", "track-confirm", true);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 16px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Every track hides a golden shortcut lane — find it, drift it, steal the win.", width / 2, 668);
}

export function drawHelpOverlay(game, width, height) {
  const ctx = game.ctx;
  ctx.fillStyle = "rgba(10,12,34,.78)";
  ctx.fillRect(0, 0, width, height);
  const x = 150, y = 54, w = width - 300, h = height - 108;
  ctx.fillStyle = "rgba(22,25,58,.97)";
  roundRect(ctx, x, y, w, h, 22);
  ctx.fill();
  ctx.strokeStyle = "#ffd23f";
  ctx.lineWidth = 3;
  ctx.stroke();
  titleText(ctx, "HOW TO PLAY", width / 2, y + 46, 44, "#ffd23f");
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 19px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  CONTROL_HELP_LINES.forEach((line, i) => ctx.fillText("•  " + line, x + 48, y + 100 + i * 30));
  ctx.fillText("•  Cross the checkered finish line first after 3 laps. Item boxes refill;", x + 48, y + 254);
  ctx.fillText("    trailing racers draw stronger items, so comebacks are always on.", x + 48, y + 282);
  ctx.fillStyle = "#4de3ff";
  ctx.font = "900 23px system-ui, sans-serif";
  ctx.fillText("THE 10 ITEMS", x + 48, y + 330);
  ITEM_CATALOG.forEach((item, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const ix = x + 64 + col * 470, iy = y + 372 + row * 44;
    drawItemIcon(ctx, item.icon, ix, iy, 34, item.color);
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 17px system-ui, sans-serif";
    ctx.fillText(item.name, ix + 30, iy - 8);
    ctx.font = "600 14px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,.78)";
    ctx.fillText(item.blurb, ix + 30, iy + 13);
  });
  addButton(game, width / 2 - 150, y + h - 72, 300, 52, "← BACK", "back-title", true);
}

export function drawPauseMenu(game, width, height) {
  const ctx = game.ctx;
  ctx.fillStyle = "rgba(10,12,34,.62)";
  ctx.fillRect(0, 0, width, height);
  titleText(ctx, "PAUSED", width / 2, 190, 72, "#ffd23f");
  addButton(game, width / 2 - 200, 262, 400, 56, "▶  RESUME RACE", "resume", true);
  addButton(game, width / 2 - 200, 332, 400, 52, "↻  RESTART RACE", "restart");
  addButton(game, width / 2 - 200, 398, 400, 52, "★  HOW TO PLAY", "help-pause");
  addButton(game, width / 2 - 200, 464, 400, 52, "✕  QUIT TO TITLE", "quit-title");
}

export function drawResultsScreen(game, width, height) {
  const ctx = game.ctx;
  const race = game.race;
  const standings = [...race.racers].sort((a, b) => a.place - b.place);
  const playerPlace = race.player.place;
  ctx.fillStyle = "rgba(13,15,40,.5)";
  ctx.fillRect(0, 0, width, height);
  const headline = playerPlace === 1 ? "🏆 YOU WIN!" : "FINISHED " + ordinalPlace(playerPlace).toUpperCase();
  titleText(ctx, headline, width / 2, 62, 64, playerPlace === 1 ? "#ffd23f" : "#4de3ff");
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 21px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(game.track.def.name + "  •  " + game.track.def.laps + " laps  •  your time " + formatRaceTime(race.player.finishTime || race.time)
    + (race.bestLap ? "  •  best lap " + formatRaceTime(race.bestLap) : ""), width / 2, 112);

  // Podium: 2nd, 1st, 3rd on gold-trimmed blocks, karts facing the crowd.
  const podium = [standings[1], standings[0], standings[2]];
  const blockH = [104, 150, 80];
  const labels = ["2nd", "1st", "3rd"];
  podium.forEach((racer, i) => {
    if (!racer) return;
    const cx = width / 2 + (i - 1) * 252;
    const baseY = 548;
    const grad = ctx.createLinearGradient(0, baseY - blockH[i], 0, baseY);
    grad.addColorStop(0, i === 1 ? "#ffd23f" : "#8d99ae");
    grad.addColorStop(1, i === 1 ? "#ff9f1c" : "#5b6478");
    ctx.fillStyle = grad;
    roundRect(ctx, cx - 112, baseY - blockH[i], 224, blockH[i], 12);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.6)";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#17182b";
    ctx.font = "900 40px system-ui, sans-serif";
    ctx.fillText(labels[i], cx, baseY - blockH[i] / 2 + 16);
    ctx.font = "900 22px system-ui, sans-serif";
    ctx.fillText(racer.def.name + (racer === race.player ? " (YOU)" : ""), cx, baseY - blockH[i] / 2 - 26);
    drawKart(ctx, previewRacer(racer.def, racer.gridSlot), cx, baseY - blockH[i] + 6, i === 1 ? 226 : 192, game.time);
    if (i === 1) {
      ctx.fillStyle = "#ffd23f";
      drawStar(ctx, cx - 118, baseY - blockH[i] - 196, 17);
      drawStar(ctx, cx + 118, baseY - blockH[i] - 196, 17);
    }
  });

  // Full standings table on the left, cup points on the right when racing a cup.
  drawStandingsTable(ctx, standings, race.player, 24, 150, 262);
  if (game.mode === "cup" && game.cup) {
    const cupRows = cupStandings(game.cup, RACER_ROSTER);
    ctx.fillStyle = "rgba(16,18,46,.85)";
    roundRect(ctx, width - 286, 150, 262, 44 + cupRows.length * 34, 16);
    ctx.fill();
    ctx.strokeStyle = "#ffd23f";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#ffd23f";
    ctx.font = "900 20px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("CUP POINTS", width - 262, 176);
    cupRows.forEach((row, i) => {
      const y = 208 + i * 34;
      const isPlayer = row.def.id === race.player.def.id;
      ctx.fillStyle = row.def.body;
      ctx.beginPath(); ctx.arc(width - 248, y, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isPlayer ? "#ffd23f" : "#ffffff";
      ctx.font = (isPlayer ? "900" : "700") + " 17px system-ui, sans-serif";
      ctx.fillText((i + 1) + "  " + row.def.name, width - 232, y);
      ctx.textAlign = "right";
      ctx.fillText(row.points + " pts", width - 48, y);
      ctx.textAlign = "left";
    });
  }

  const nextLabel = game.mode === "cup"
    ? (game.cup && game.cup.finished ? "🏆 FINAL CUP STANDINGS" : "NEXT CUP RACE →")
    : "↻  RACE AGAIN";
  addButton(game, width / 2 - 430, 566, 400, 58, nextLabel, "results-next", true);
  addButton(game, width / 2 + 30, 566, 400, 58, "TITLE SCREEN", "quit-title");
  ctx.fillStyle = "rgba(255,255,255,.9)";
  ctx.font = "700 15.5px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Coins collected: " + race.player.coins + "   •   Top speed wins nothing without a drift — rematch?", width / 2, 656);
}

function drawStandingsTable(ctx, standings, player, x, y, w) {
  ctx.fillStyle = "rgba(16,18,46,.85)";
  roundRect(ctx, x, y, w, 44 + standings.length * 34, 16);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.4)";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = "#4de3ff";
  ctx.font = "900 20px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("RACE RESULTS", x + 24, y + 26);
  standings.forEach((racer, i) => {
    const yy = y + 58 + i * 34;
    const isPlayer = racer === player;
    if (isPlayer) {
      ctx.fillStyle = "rgba(255,210,63,.25)";
      roundRect(ctx, x + 10, yy - 14, w - 20, 28, 8);
      ctx.fill();
    }
    ctx.fillStyle = racer.def.body;
    ctx.beginPath(); ctx.arc(x + 28, yy, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = isPlayer ? "#ffd23f" : "#ffffff";
    ctx.font = (isPlayer ? "900" : "700") + " 17px system-ui, sans-serif";
    ctx.fillText((i + 1) + "  " + racer.def.name + (isPlayer ? " (YOU)" : ""), x + 46, yy);
    ctx.textAlign = "right";
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillText(racer.finishTime ? formatRaceTime(racer.finishTime) : "—", x + w - 20, yy);
    ctx.textAlign = "left";
  });
}

export function drawCupFinalScreen(game, width, height) {
  const ctx = game.ctx;
  const rows = cupStandings(game.cup, RACER_ROSTER);
  const playerRow = rows.findIndex((row) => row.def.id === game.race.player.def.id);
  ctx.fillStyle = "rgba(13,15,40,.55)";
  ctx.fillRect(0, 0, width, height);
  titleText(ctx, "GRAND PRIX CHAMPION", width / 2, 66, 58, "#ffd23f");
  const champion = rows[0];
  drawKart(ctx, previewRacer(champion.def, 0), width / 2, 372, 330, game.time);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 34px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(champion.def.name + " the " + champion.def.species + " — " + champion.points + " pts", width / 2, 404);
  ctx.fillStyle = "#ffd23f";
  ctx.font = "800 21px system-ui, sans-serif";
  ctx.fillText("You finished " + ordinalPlace(playerRow + 1) + " in the cup and take home the " + trophyForPlace(playerRow + 1) + ".", width / 2, 442);
  rows.forEach((row, i) => {
    const x = width / 2 - 330 + (i % 2) * 350;
    const y = 486 + Math.floor(i / 2) * 36;
    ctx.fillStyle = row.def.body;
    ctx.beginPath(); ctx.arc(x + 12, y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 18px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText((i + 1) + "  " + row.def.name + " — " + row.points + " pts (" + row.wins + " wins)", x + 32, y);
  });
  addButton(game, width / 2 - 430, 646, 400, 54, "🏆  NEW GRAND PRIX", "mode-cup", true);
  addButton(game, width / 2 + 30, 646, 400, 54, "TITLE SCREEN", "quit-title");
}
