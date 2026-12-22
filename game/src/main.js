// main.js — Comet Kart Carnival: game state, race flow, item effects,
// collisions, lap and finish logic, and the render loop that ties the road,
// karts, HUD and menus together. 4 tracks, 8 racers, 10 items, 3 laps each,
// a 4-race Grand Prix cup, single races and time trials.

import { TRACK_CATALOG, buildTrack, segmentAt, SEGMENT_LENGTH } from "./tracks.js";
import { RACER_ROSTER, shuffledGridOrder } from "./racers.js";
import { grantItemForPlace, itemById } from "./items.js";
import { InputControls } from "./input-controls.js";
import { AudioSynth } from "./audio-synth.js";
import { ParticleSystem } from "./particles.js";
import { updateKartPhysics, applyBoost, spinOutKart, driftTier } from "./physics-drift.js";
import { makeAiDriver, aiDrivingInput, applyAiPace } from "./ai-racers.js";
import { renderRaceScene, ITEM_BOX_LANES } from "./render-road.js";
import { drawKart } from "./render-karts.js";
import { drawRaceHud, drawCountdownLights } from "./hud-minimap.js";
import {
  drawTitleScreen, drawRacerSelect, drawTrackSelect, drawHelpOverlay,
  drawPauseMenu, drawResultsScreen, drawCupFinalScreen,
} from "./menus.js";
import { assignRacePlaces, newCupState, recordCupRace, CUP_TRACK_ORDER } from "./championship.js";
import { clampValue, makeSeededRandom, wrapDistance } from "./seeded-random.js";

const WIDTH = 1280;
const HEIGHT = 720;
const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(window.location.search);

const game = {
  ctx, canvas, buttons: [], time: 0, skyOffset: 0,
  screen: "title", helpReturn: "title", mode: "cup",
  trackIndex: 0, racerIndex: 0, track: null, race: null, cup: null,
  raceCounter: 0, shot: params.get("shot"), autopilot: params.has("demo"),
  particles: new ParticleSystem(makeSeededRandom(20261222)),
  audio: new AudioSynth(),
  input: null,
};
game.input = new InputControls(canvas, handlePress);
window.__cometKart = game;

function makeRacerState(def, gridSlot, isPlayer, track, random) {
  const row = Math.floor(gridSlot / 2);
  const lane = (gridSlot % 2 === 0 ? -0.52 : 0.52) + (row - 1.5) * 0.13;
  const total = -1100 - row * 880;
  return {
    def, gridSlot, isPlayer, x: lane, s: track.length + total, total,
    lap: 1, place: gridSlot + 1, speed: 0, steerVisual: 0,
    drifting: false, driftDirection: 0, driftCharge: 0, driftReleased: false,
    boostTime: 0, boostStrength: 1, item: null, shield: false,
    spinTime: 0, spinAngle: 0, ghostTime: 0, giantTime: 0, shrinkTime: 0,
    magnetTime: 0, invulnerableTime: 0, coins: 0, finished: false, finishTime: null,
    offRoad: false, onShortcut: false, barrierHit: false,
    ai: makeAiDriver(random, def.aggression),
    startDelay: isPlayer ? 0 : 0.12 + random() * 0.4,
  };
}

function startRace(trackIndex, options = {}) {
  game.trackIndex = trackIndex;
  game.track = buildTrack(TRACK_CATALOG[trackIndex]);
  game.raceCounter += 1;
  const random = makeSeededRandom(77000 + trackIndex * 131 + game.raceCounter * 977);
  const order = shuffledGridOrder(random, game.racerIndex);
  const racers = order.map((rosterIndex, slot) =>
    makeRacerState(RACER_ROSTER[rosterIndex], slot, rosterIndex === game.racerIndex, game.track, random));
  game.race = {
    racers, player: racers.find((r) => r.isPlayer), random,
    time: 0, countdown: options.countdown ?? 3.4, mode: game.mode,
    hazards: [], projectiles: [], boxRespawn: new Map(), collectedCoins: new Set(),
    message: "", messageTime: 0, rouletteTime: 0, pendingItem: null,
    bestLap: null, lapStartTime: 0, resultsRecorded: false, attract: !!options.attract,
    countdownStage: 4, finishCelebrated: false,
  };
  assignRacePlaces(racers);
  game.screen = options.screen || "countdown";
}

function showMessage(text, seconds = 1.8) {
  game.race.message = text;
  game.race.messageTime = seconds;
}

function useItem(racer) {
  const race = game.race;
  if (!racer.item || racer.spinTime > 0 || racer.finished) return;
  const item = racer.item;
  racer.item = null;
  const isPlayer = racer === race.player;
  if (item === "comet") { applyBoost(racer, 2.1, 1.3); if (isPlayer) game.audio.playBoost(); }
  else if (item === "mini") { applyBoost(racer, 1.0, 1.12); if (isPlayer) game.audio.playBoost(); }
  else if (item === "bubble") { racer.shield = true; if (isPlayer) game.audio.playShieldBlock(); }
  else if (item === "ghost") { racer.ghostTime = 5; if (isPlayer) showMessage("GHOST VEIL!", 1.2); }
  else if (item === "giant") { racer.giantTime = 6; if (isPlayer) showMessage("GIANT WHEELS!", 1.2); }
  else if (item === "magnet") { racer.magnetTime = 7; if (isPlayer) showMessage("COIN MAGNET!", 1.2); }
  else if (item === "oil") {
    race.hazards.push({ type: "oil", s: racer.s - 700, x: racer.x, owner: racer, age: 0 });
  } else if (item === "seeker" || item === "bomb") {
    race.projectiles.push({
      type: item, s: racer.s + 500, x: racer.x, owner: racer,
      speed: item === "seeker" ? 16800 : 13800, age: 0,
    });
    if (isPlayer) game.audio.playLaunch();
  } else if (item === "storm") {
    let zapped = 0;
    for (const other of race.racers) {
      if (other !== racer && other.place < racer.place && !other.finished) {
        if (other.shield) { other.shield = false; other.invulnerableTime = 1; }
        else { other.shrinkTime = 3.6; other.speed *= 0.55; zapped++; }
      }
    }
    showMessage(isPlayer ? "STORM ZAP! " + zapped + " karts shrunk!" : racer.def.name + " called a STORM!", 2);
    game.audio.playZap();
  }
  if (isPlayer && itemById(item)) game.audio.playClick();
}

function hitRacer(victim, attacker) {
  if (victim.finished || victim.invulnerableTime > 0) return;
  const hadShield = victim.shield;
  const spun = spinOutKart(victim);
  if (victim === game.race.player) {
    if (hadShield) { showMessage("SHIELD BLOCKED IT!", 1.4); game.audio.playShieldBlock(); }
    else if (spun) { showMessage("SPUN OUT!", 1.4); game.audio.playHit(); }
  } else if (attacker === game.race.player && spun) {
    showMessage("DIRECT HIT ON " + victim.def.name.toUpperCase() + "!", 1.5);
    game.audio.playHit();
  }
}

function checkPickups(racer, previousSegmentIndex) {
  const race = game.race;
  const segment = segmentAt(game.track, racer.s);
  if (segment.index === previousSegmentIndex || racer.finished) return;
  if (segment.itemRow && !racer.item && racer.spinTime <= 0) {
    ITEM_BOX_LANES.forEach((lane, laneIndex) => {
      const key = segment.index + ":" + laneIndex;
      if (Math.abs(racer.x - lane) < 0.2 && (race.boxRespawn.get(key) || 0) <= race.time && !racer.item) {
        race.boxRespawn.set(key, race.time + 5);
        const granted = game.mode === "trial"
          ? (race.random() < 0.6 ? "comet" : "mini")
          : grantItemForPlace(racer.place, race.random);
        if (racer === race.player) {
          race.pendingItem = granted;
          race.rouletteTime = 0.9;
          game.audio.playPickup();
        } else {
          racer.item = granted;
          racer.ai.itemTimer = 1.2 + race.random() * 3;
        }
      }
    });
  }
  if (segment.coinLane !== null && !race.collectedCoins.has(segment.index)) {
    const magnetReach = racer.magnetTime > 0 ? 1.4 : 0.36;
    if (Math.abs(racer.x - segment.coinLane) < magnetReach) {
      race.collectedCoins.add(segment.index);
      racer.coins = Math.min(20, racer.coins + 1);
      if (racer === race.player) game.audio.playCoin();
    }
  }
  if (segment.boostLane !== null && segment.boostLane !== undefined
      && Math.abs(racer.x - segment.boostLane) < 0.34 && racer.boostTime <= 0) {
    applyBoost(racer, 0.95, 1.14);
    if (racer === race.player) { game.audio.playBoost(); showMessage("BOOST PAD!", 0.9); }
  }
}

function updateProjectilesAndHazards(dt) {
  const race = game.race;
  for (const shot of race.projectiles) {
    shot.age += dt;
    shot.s += shot.speed * dt;
    if (shot.s >= game.track.length) shot.s -= game.track.length;
    if (shot.type === "seeker") {
      const target = race.racers
        .filter((r) => r !== shot.owner && !r.finished)
        .map((r) => ({ r, dz: wrapDistance(r.s - shot.s, game.track.length) }))
        .filter((entry) => entry.dz > -300 && entry.dz < 9000)
        .sort((a, b) => a.dz - b.dz)[0];
      if (target) shot.x += clampValue(target.r.x - shot.x, -dt * 2.6, dt * 2.6);
    }
    for (const victim of race.racers) {
      if (victim === shot.owner || victim.finished) continue;
      const dz = wrapDistance(victim.s - shot.s, game.track.length);
      if (Math.abs(dz) < 620 && Math.abs(victim.x - shot.x) < 0.42) {
        hitRacer(victim, shot.owner);
        shot.age = 99;
        if (shot.type === "bomb") {
          for (const near of race.racers) {
            if (near !== victim && near !== shot.owner
                && Math.abs(wrapDistance(near.s - shot.s, game.track.length)) < 1500
                && Math.abs(near.x - shot.x) < 0.8) hitRacer(near, shot.owner);
          }
        }
      }
    }
  }
  race.projectiles = race.projectiles.filter((shot) => shot.age < 4.5);
  for (const hazard of race.hazards) {
    hazard.age += dt;
    for (const victim of race.racers) {
      if (victim.finished || (victim === hazard.owner && hazard.age < 2.5)) continue;
      const dz = wrapDistance(victim.s - hazard.s, game.track.length);
      if (Math.abs(dz) < 560 && Math.abs(victim.x - hazard.x) < 0.4) {
        hitRacer(victim, hazard.owner);
        hazard.age = 99;
      }
    }
  }
  race.hazards = race.hazards.filter((hazard) => hazard.age < 26);
}

function checkKartCollisions() {
  const racers = game.race.racers;
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i], b = racers[j];
      if (a.ghostTime > 0 || b.ghostTime > 0) continue;
      const dz = wrapDistance(b.s - a.s, game.track.length);
      if (Math.abs(dz) < 780 && Math.abs(a.x - b.x) < 0.4) {
        const push = (0.4 - Math.abs(a.x - b.x)) * 0.5;
        const direction = a.x <= b.x ? -1 : 1;
        const aWeight = a.def.weight + (a.giantTime > 0 ? 4 : 0);
        const bWeight = b.def.weight + (b.giantTime > 0 ? 4 : 0);
        a.x += direction * push * (bWeight / (aWeight + bWeight)) * 2;
        b.x -= direction * push * (aWeight / (aWeight + bWeight)) * 2;
        if (a.giantTime > 0 && b.spinTime <= 0) hitRacer(b, a);
        else if (b.giantTime > 0 && a.spinTime <= 0) hitRacer(a, b);
        const slower = a.speed < b.speed ? a : b;
        const faster = slower === a ? b : a;
        faster.speed = Math.max(faster.speed * 0.94, slower.speed);
        slower.speed *= 1.02;
      }
    }
  }
}

function updateRace(dt) {
  const race = game.race;
  const track = game.track;
  if (race.countdown > 0) {
    race.countdown -= dt;
    const stage = race.countdown > 2.2 ? 3 : race.countdown > 1.4 ? 2 : race.countdown > 0.6 ? 1 : 0;
    if (stage !== race.countdownStage) {
      race.countdownStage = stage;
      game.audio.playCountdown(stage === 0);
      if (stage === 0) {
        const input = game.input.drivingState(false);
        if (input.accelerate && !race.attract) {
          applyBoost(race.player, 1.1, 1.15);
          showMessage("ROCKET START!", 1.4);
        }
      }
    }
    return;
  }
  race.time += dt;
  if (race.messageTime > 0) race.messageTime -= dt;
  if (race.rouletteTime > 0) {
    race.rouletteTime -= dt;
    if (race.rouletteTime <= 0 && race.pendingItem) {
      race.player.item = race.pendingItem;
      race.pendingItem = null;
      showMessage(itemById(race.player.item).name.toUpperCase() + "!", 1.1);
    }
  }

  for (const racer of race.racers) {
    const previousSegment = segmentAt(track, racer.s).index;
    let input;
    if (racer === race.player && !race.attract && !game.autopilot) {
      input = game.input.drivingState(true);
      if (input.itemHeld && racer.item) useItem(racer);
    } else {
      input = aiDrivingInput(track, racer, race.racers, race.hazards, dt, race.random);
      if (race.time < racer.startDelay) input.accelerate = false;
      if (input.useItem) useItem(racer);
      applyAiPace(racer, race.player.total, dt);
    }
    const wasDrifting = racer.drifting;
    updateKartPhysics(track, racer, input, dt);
    if (racer === race.player && wasDrifting && !racer.drifting && racer.boostTime > 0) {
      game.audio.playBoost();
      showMessage("MINI-TURBO!", 0.9);
    }
    checkPickups(racer, previousSegment);

    const lapBoundary = racer.lap * track.length;
    if (!racer.finished && racer.total >= lapBoundary) {
      if (racer.lap >= track.def.laps) {
        racer.finished = true;
        racer.finishTime = race.time;
        if (racer === race.player) finishPlayerRace();
      } else {
        racer.lap += 1;
        if (racer === race.player) {
          const lapTime = race.time - race.lapStartTime;
          race.lapStartTime = race.time;
          if (lapTime > 4 && (!race.bestLap || lapTime < race.bestLap)) race.bestLap = lapTime;
          race.collectedCoins.clear();
          showMessage(racer.lap === track.def.laps ? "FINAL LAP!" : "LAP " + racer.lap + "!", 1.8);
          game.audio.playLap();
        }
      }
    }
  }
  checkKartCollisions();
  updateProjectilesAndHazards(dt);
  assignRacePlaces(race.racers);
  game.skyOffset += segmentAt(track, race.player.s).curve * race.player.speed * dt * 0.000012;

  if (race.attract && (race.player.finished || race.time > 50)) {
    startRace((game.trackIndex + 1) % TRACK_CATALOG.length, { attract: true, countdown: 0, screen: "title" });
  }
}

function finishPlayerRace() {
  const race = game.race;
  assignRacePlaces(race.racers);
  if (game.mode === "cup" && game.cup && !race.resultsRecorded) {
    recordCupRace(game.cup, [...race.racers].sort((a, b) => a.place - b.place));
    race.resultsRecorded = true;
  }
  game.audio.playFinish(race.player.place === 1);
  if (race.player.place <= 3) game.particles.confettiRain(WIDTH);
  if (!race.attract) game.screen = "results";
}

function handleAction(action) {
  game.audio.ensureStarted();
  game.audio.playClick();
  if (action === "mode-cup") { game.mode = "cup"; game.cup = newCupState(); game.screen = "racer"; }
  else if (action === "mode-single") { game.mode = "single"; game.cup = null; game.screen = "racer"; }
  else if (action === "mode-trial") { game.mode = "trial"; game.cup = null; game.screen = "racer"; }
  else if (action === "help") { game.helpReturn = "title"; game.screen = "help"; }
  else if (action === "help-pause") { game.helpReturn = "paused"; game.screen = "help"; }
  else if (action === "back-title" || action === "quit-title") {
    game.screen = "title";
    startRace(game.trackIndex, { attract: true, countdown: 0, screen: "title" });
  } else if (action.startsWith("racer-")) game.racerIndex = Number(action.slice(6));
  else if (action === "racer-confirm") {
    if (game.mode === "cup") startRace(CUP_TRACK_ORDER[0]);
    else game.screen = "track";
  } else if (action === "back-racer") game.screen = "racer";
  else if (action.startsWith("track-")) game.trackIndex = Number(action.slice(6));
  else if (action === "track-confirm") startRace(game.trackIndex);
  else if (action === "resume") game.screen = "racing";
  else if (action === "restart") startRace(game.trackIndex);
  else if (action === "results-next") {
    if (game.mode === "cup" && game.cup) {
      if (game.cup.finished) { game.screen = "cupFinal"; game.particles.confettiRain(WIDTH); }
      else startRace(CUP_TRACK_ORDER[game.cup.raceIndex]);
    } else startRace(game.trackIndex);
  }
}

function handlePress(key) {
  game.audio.ensureStarted();
  if (key === "m") { game.audio.toggleMute(); return; }
  if (key === "click") {
    const mouse = game.input.mouse;
    const button = [...game.buttons].reverse().find((b) =>
      mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h);
    if (button) handleAction(button.action);
    return;
  }
  if (game.screen === "title" && key === "enter") handleAction("mode-cup");
  else if (game.screen === "racer") {
    if (key === "arrowleft") game.racerIndex = (game.racerIndex + 7) % 8;
    else if (key === "arrowright") game.racerIndex = (game.racerIndex + 1) % 8;
    else if (key === "arrowup") game.racerIndex = (game.racerIndex + 4) % 8;
    else if (key === "arrowdown") game.racerIndex = (game.racerIndex + 4) % 8;
    else if (key === "enter") handleAction("racer-confirm");
    else if (key === "escape") handleAction("back-title");
  } else if (game.screen === "track") {
    if (key === "arrowleft") game.trackIndex = (game.trackIndex + 3) % 4;
    else if (key === "arrowright") game.trackIndex = (game.trackIndex + 1) % 4;
    else if (key === "enter") handleAction("track-confirm");
    else if (key === "escape") handleAction("back-racer");
  } else if ((game.screen === "racing" || game.screen === "countdown") && (key === "p" || key === "escape")) {
    game.screen = "paused";
  } else if (game.screen === "paused") {
    if (key === "p" || key === "escape" || key === "enter") game.screen = game.race.countdown > 0 ? "countdown" : "racing";
    else if (key === "r") handleAction("restart");
  } else if (game.screen === "help" && (key === "escape" || key === "enter")) {
    game.screen = game.helpReturn;
  } else if (game.screen === "results" && key === "enter") handleAction("results-next");
  else if (game.screen === "cupFinal" && key === "enter") handleAction("quit-title");
}

// Deterministic screenshot states (?shot=cover|grid|race|podium): the same
// scenes a player reaches, frozen at a fixed moment so the cover and the
// other screenshots are real renders of this exact code, every time.
function arrangeScreenshotGrid() {
  // Stagger the grid so every kart reads in the screenshot: two rows of
  // rivals ahead of the player, finish gantry and checkered line beyond.
  const race = game.race;
  race.player.x = 0;
  const slots = [
    [2400, -0.62], [2400, -0.21], [2400, 0.21], [2400, 0.62],
    [4100, -0.42], [4100, 0], [4100, 0.42],
  ];
  race.racers.filter((r) => r !== race.player).forEach((racer, i) => {
    racer.total = race.player.total + slots[i][0];
    racer.s = ((race.player.s + slots[i][0]) % game.track.length + game.track.length) % game.track.length;
    racer.x = slots[i][1];
  });
  assignRacePlaces(race.racers);
}

function setupScreenshotState(name) {
  game.time = 2.4;
  if (name === "cover") {
    game.mode = "cup";
    startRace(0, { attract: true, countdown: 0, screen: "title" });
    arrangeScreenshotGrid();
    game.screen = "title";
  } else if (name === "grid") {
    game.mode = "single";
    startRace(0, { countdown: 2.6, screen: "countdown" });
    game.race.countdown = 2.6;
    arrangeScreenshotGrid();
  } else if (name === "race") {
    game.mode = "single";
    startRace(1, { countdown: 0, screen: "racing" });
    const race = game.race;
    const itemSegment = game.track.itemRows[1];
    const playerS = itemSegment * SEGMENT_LENGTH - 2600;
    const placeRacer = (racer, totalAhead, lane, speed) => {
      racer.total = game.track.length + playerS + totalAhead;
      racer.s = ((playerS + totalAhead) % game.track.length + game.track.length) % game.track.length;
      racer.x = lane;
      racer.speed = speed;
      racer.lap = 2;
    };
    const rivals = race.racers.filter((r) => r !== race.player);
    placeRacer(race.player, 0, -0.28, 11800);
    race.player.boostTime = 1.2;
    race.player.item = "seeker";
    race.player.coins = 7;
    race.player.steerVisual = -0.5;
    placeRacer(rivals[0], 2500, 0.34, 10900);
    placeRacer(rivals[1], 5600, -0.55, 10600);
    placeRacer(rivals[2], -1900, 0.52, 11200);
    placeRacer(rivals[3], -3400, -0.6, 10400);
    placeRacer(rivals[4], -4800, 0.1, 10100);
    placeRacer(rivals[5], -6200, 0.15, 9900);
    placeRacer(rivals[6], -7800, -0.2, 9800);
    rivals[0].shield = true;
    race.time = 24.6;
    race.bestLap = 31.4;
    race.hazards.push({ type: "oil", s: playerS + 5200, x: -0.55, owner: rivals[0], age: 3 });
    race.projectiles.push({ type: "seeker", s: playerS + 3400, x: 0.05, owner: race.player, speed: 16800, age: 0.4 });
    assignRacePlaces(race.racers);
    showMessage("LAP 2!", 2);
    game.screen = "racing";
  } else if (name === "podium") {
    game.mode = "cup";
    game.cup = newCupState();
    startRace(2, { countdown: 0, screen: "results" });
    const race = game.race;
    const order = [race.player, ...race.racers.filter((r) => r !== race.player)];
    order.forEach((racer, i) => {
      racer.place = i + 1;
      racer.finished = true;
      racer.finishTime = 58.4 + i * 1.9;
      racer.total = game.track.length * 3 - i * 3000;
      racer.lap = 3;
    });
    race.player.coins = 11;
    race.bestLap = 18.6;
    recordCupRace(game.cup, order);
    game.particles.confettiRain(WIDTH);
    for (let i = 0; i < 40; i++) game.particles.update(1 / 30);
    game.screen = "results";
  }
}

function drawPlayerKart() {
  const player = game.race.player;
  const kartWidth = 344;
  const centerX = WIDTH / 2 + player.steerVisual * 26;
  const bottomY = HEIGHT - 8 + (player.offRoad && player.speed > 2000 ? Math.sin(game.time * 42) * 4 : 0);
  if (player.boostTime > 0) game.particles.boostFlames(centerX, bottomY - kartWidth * 0.1, 1.15);
  if (player.drifting) {
    const tier = driftTier(player);
    game.particles.driftSparks(centerX - kartWidth * 0.42, bottomY - 14, tier, 1.1);
    game.particles.driftSparks(centerX + kartWidth * 0.42, bottomY - 14, tier, 1.1);
  }
  if (player.offRoad && player.speed > 3000) {
    game.particles.spawn(centerX, bottomY - 8, {
      count: 2, color: ["#c9a86a", "#ffffff"], speed: 130, size: 6, life: 0.5, angle: Math.PI / 2, spread: 1.4,
    });
  }
  drawKart(ctx, player, centerX, bottomY, kartWidth, game.time);
}

function render() {
  game.buttons = [];
  renderRaceScene(ctx, game, WIDTH, HEIGHT);
  const inRace = ["countdown", "racing", "paused"].includes(game.screen);
  if (inRace || game.screen === "title") drawPlayerKart();
  game.particles.draw(ctx);
  if (game.screen === "title") drawTitleScreen(game, WIDTH, HEIGHT);
  else if (game.screen === "racer") drawRacerSelect(game, WIDTH, HEIGHT);
  else if (game.screen === "track") drawTrackSelect(game, WIDTH, HEIGHT);
  else if (game.screen === "help") drawHelpOverlay(game, WIDTH, HEIGHT);
  else if (game.screen === "countdown") {
    drawRaceHud(ctx, game, WIDTH, HEIGHT);
    drawCountdownLights(ctx, game.race.countdown, WIDTH, HEIGHT);
  } else if (game.screen === "racing") drawRaceHud(ctx, game, WIDTH, HEIGHT);
  else if (game.screen === "paused") { drawRaceHud(ctx, game, WIDTH, HEIGHT); drawPauseMenu(game, WIDTH, HEIGHT); }
  else if (game.screen === "results") drawResultsScreen(game, WIDTH, HEIGHT);
  else if (game.screen === "cupFinal") drawCupFinalScreen(game, WIDTH, HEIGHT);
  canvas.dataset.screen = game.screen;
  canvas.dataset.lap = String(game.race ? game.race.player.lap : 0);
  canvas.dataset.place = String(game.race ? game.race.player.place : 0);
  canvas.dataset.speed = String(game.race ? Math.round(game.race.player.speed) : 0);
}

let lastTimestamp = null;
function frame(timestamp) {
  const dt = lastTimestamp === null ? 1 / 60 : clampValue((timestamp - lastTimestamp) / 1000, 0, 1 / 20);
  lastTimestamp = timestamp;
  if (!game.shot) {
    game.time += dt;
    if (["countdown", "racing"].includes(game.screen) || game.screen === "title") {
      const wasCountdown = game.race.countdown > 0;
      updateRace(dt / 2);
      updateRace(dt / 2);
      if (wasCountdown && game.race.countdown <= 0 && game.screen === "countdown") game.screen = "racing";
    }
    game.particles.update(dt);
    const racing = game.screen === "racing";
    game.audio.setEngine(clampValue(game.race.player.speed / 13000, 0, 1), racing);
    game.audio.updateMusic(dt, game.track.def, racing || game.screen === "title");
  }
  render();
  requestAnimationFrame(frame);
}

// Boot into the attract-mode title, a demo race, or a screenshot state.
if (game.shot) setupScreenshotState(game.shot);
else if (game.autopilot) { game.mode = "single"; startRace(0, { countdown: 0.2 }); }
else startRace(0, { attract: true, countdown: 0, screen: "title" });
requestAnimationFrame(frame);
