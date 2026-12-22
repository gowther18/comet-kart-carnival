// ai-racers.js — rival drivers: racing lines, item use, hazard dodging,
// shortcut hunting and gentle rubber-banding that keeps the pack honest.
// Each rival has a skill and aggression from its roster entry, so Rex barges
// and Kojo threads hairpins, and no two races unfold the same way.

import { clampValue, wrapDistance } from "./seeded-random.js";
import { trackCurveAhead, segmentAt } from "./tracks.js";
import { racerTopSpeed } from "./racers.js";

export function makeAiDriver(random, aggression) {
  return {
    skill: 0.9 + random() * 0.13,
    aggression,
    laneBias: (random() - 0.5) * 0.9,
    thinkTimer: random() * 0.4,
    targetX: 0,
    itemTimer: 1 + random() * 3,
    mistakeTimer: 4 + random() * 9,
    mistakeTime: 0,
    wantsItem: false,
  };
}

export function aiDrivingInput(track, racer, racers, hazards, dt, random) {
  const ai = racer.ai;
  ai.thinkTimer -= dt;
  ai.wantsItem = false;

  if (ai.thinkTimer <= 0) {
    ai.thinkTimer = 0.22 + random() * 0.2;
    const curve = trackCurveAhead(track, racer.s + 2600, 16);
    // Apex the corner: sit inside the bend, then drift back out.
    let target = clampValue(-curve * 0.34, -0.78, 0.78) + ai.laneBias * 0.35;

    // Hunt the shortcut when it is coming up and this driver is bold enough.
    const ahead = segmentAt(track, racer.s + 5200);
    if (ahead.shortcutSide !== 0 && ai.aggression > 0.42) target = ahead.shortcutSide * 1.55;

    // Dodge dropped hazards and slow karts directly ahead.
    for (const hazard of hazards) {
      const dz = wrapDistance(hazard.s - racer.s, track.length);
      if (dz > 300 && dz < 4200 && Math.abs(hazard.x - racer.x) < 0.5) {
        target = clampValue(hazard.x + (racer.x >= hazard.x ? 0.85 : -0.85), -0.9, 0.9);
      }
    }
    for (const other of racers) {
      if (other === racer) continue;
      const dz = wrapDistance(other.s - racer.s, track.length);
      if (dz > 200 && dz < 2600 && Math.abs(other.x - racer.x) < 0.42) {
        target = clampValue(other.x + (ai.aggression > 0.7 ? 0.3 : 0.8) * (racer.x >= other.x ? 1 : -1), -1.7, 1.7);
      }
    }
    ai.targetX = target;
  }

  // Occasional mistakes: a wobble wide, worse for low-skill drivers.
  ai.mistakeTimer -= dt;
  if (ai.mistakeTimer <= 0) {
    ai.mistakeTimer = 5 + random() * 10 / ai.skill;
    ai.mistakeTime = random() < 0.55 ? 0.7 : 0;
  }
  if (ai.mistakeTime > 0) ai.mistakeTime -= dt;

  const steer = clampValue((ai.targetX - racer.x) * 2.4, -1, 1) * (ai.mistakeTime > 0 ? 0.25 : 1);
  const curveNow = Math.abs(trackCurveAhead(track, racer.s + 1800, 12));
  const brake = curveNow > 4.4 && racer.speed > racerTopSpeed(racer.def) * 0.92 && ai.skill < 0.98;
  const drift = curveNow > 2.6 && racer.speed > 6500 && Math.abs(steer) > 0.45;

  // Use a held item after a personality-flavoured delay.
  if (racer.item && racer.spinTime <= 0) {
    ai.itemTimer -= dt;
    if (ai.itemTimer <= 0) {
      ai.wantsItem = true;
      ai.itemTimer = 1.5 + random() * 3.5;
    }
  }
  return { steer, accelerate: !brake, brake, drift, useItem: ai.wantsItem };
}

// Rubber-banding: rivals far behind get a little pace, runaway leaders ease
// off a touch. It is capped small, so driving well still wins races.
export function rubberBandFactor(racer, playerTotal) {
  const gap = playerTotal - racer.total;
  return clampValue(1 + gap / 260000, 0.94, 1.07);
}

export function applyAiPace(racer, playerTotal, dt) {
  const factor = rubberBandFactor(racer, playerTotal) * racer.ai.skill;
  const cap = racerTopSpeed(racer.def) * factor;
  if (racer.boostTime <= 0 && racer.speed > cap) racer.speed -= (racer.speed - cap) * Math.min(1, dt * 1.6);
  if (racer.speed < cap * 0.97) racer.speed += 900 * dt * factor;
}
