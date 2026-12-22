// physics-drift.js — kart movement: pedals, steering, centrifugal pull,
// off-road drag, boost pads, shortcut lanes and the drift mini-turbo.
// Holding drift through a corner charges blue then purple sparks; releasing
// fires a mini-turbo, so a good racing line is worth real time.

import { clampValue } from "./seeded-random.js";
import { segmentAt } from "./tracks.js";
import { racerTopSpeed, racerAcceleration, racerSteeringPower } from "./racers.js";

export const CENTRIFUGAL_FORCE = 0.31;
export const OFFROAD_TOP_FRACTION = 0.42;
export const DRIFT_TIER_ONE_SECONDS = 0.9;
export const DRIFT_TIER_TWO_SECONDS = 1.9;

export function isOnRoad(racer) {
  return Math.abs(racer.x) <= 1.02;
}

export function isOnShortcut(track, racer) {
  const segment = segmentAt(track, racer.s);
  return segment.shortcutSide !== 0 && racer.x * segment.shortcutSide > 1.18 && Math.abs(racer.x) < 2.05;
}

export function applyBoost(racer, seconds, strength = 1) {
  racer.boostTime = Math.max(racer.boostTime, seconds);
  racer.boostStrength = Math.max(racer.boostStrength, strength);
}

export function spinOutKart(racer, seconds = 1.15) {
  if (racer.ghostTime > 0) return false;
  if (racer.shield) {
    racer.shield = false;
    racer.invulnerableTime = 1.2;
    return false;
  }
  racer.spinTime = Math.max(racer.spinTime, seconds);
  racer.speed *= 0.32;
  racer.driftCharge = 0;
  racer.drifting = false;
  return true;
}

export function updateKartPhysics(track, racer, input, dt) {
  const segment = segmentAt(track, racer.s);
  const speedFraction = clampValue(racer.speed / racerTopSpeed(racer.def), 0, 1.35);
  const onShortcut = isOnShortcut(track, racer);
  racer.onShortcut = onShortcut;

  if (racer.spinTime > 0) {
    racer.spinTime -= dt;
    racer.spinAngle += dt * Math.PI * 2 * 1.4;
    input = { steer: 0, accelerate: false, brake: false, drift: false };
  } else {
    racer.spinAngle = 0;
  }

  // Steering: karts turn harder at speed, and much harder while drifting.
  const wantDrift = input.drift && Math.abs(input.steer) > 0.15 && racer.speed > 4200;
  if (wantDrift && !racer.drifting) {
    racer.drifting = true;
    racer.driftDirection = Math.sign(input.steer);
    racer.driftCharge = 0;
  }
  if (racer.drifting) {
    if (!input.drift || racer.speed < 2600) {
      // Release: cash the charge in as a mini-turbo.
      if (racer.driftCharge >= DRIFT_TIER_TWO_SECONDS) applyBoost(racer, 1.5, 1.25);
      else if (racer.driftCharge >= DRIFT_TIER_ONE_SECONDS) applyBoost(racer, 0.95, 1.1);
      racer.drifting = false;
      racer.driftCharge = 0;
      racer.driftReleased = true;
    } else {
      racer.driftCharge += dt * (1 + Math.abs(segment.curve) * 0.16);
      racer.steerVisual = racer.driftDirection * 0.85;
    }
  }
  const steerPower = racerSteeringPower(racer.def) * (racer.drifting ? 1.45 : 1);
  const steerAmount = input.steer * steerPower * dt * clampValue(speedFraction * 1.6, 0.12, 1.25);
  racer.x += steerAmount;
  racer.steerVisual = racer.drifting ? racer.steerVisual : input.steer * clampValue(speedFraction, 0, 1);

  // The corner throws you outward; drifting resists it, which is the point.
  const centrifugal = segment.curve * speedFraction * CENTRIFUGAL_FORCE * dt * (racer.drifting ? 0.45 : 1);
  racer.x -= centrifugal * 2.1;

  // Pedals and top speed, with boost, coins, giant wheels and storm shrink.
  let topSpeed = racerTopSpeed(racer.def);
  if (racer.boostTime > 0) {
    racer.boostTime -= dt;
    topSpeed *= 1.28 * racer.boostStrength;
    racer.speed += 9000 * dt;
  } else {
    racer.boostStrength = 1;
  }
  topSpeed += Math.min(racer.coins, 10) * 55;
  if (racer.giantTime > 0) { racer.giantTime -= dt; topSpeed *= 1.13; }
  if (racer.ghostTime > 0) { racer.ghostTime -= dt; topSpeed *= 1.1; }
  if (racer.shrinkTime > 0) { racer.shrinkTime -= dt; topSpeed *= 0.62; }
  if (racer.magnetTime > 0) racer.magnetTime -= dt;
  if (racer.invulnerableTime > 0) racer.invulnerableTime -= dt;

  const offRoad = !isOnRoad(racer) && !onShortcut;
  racer.offRoad = offRoad;
  if (input.accelerate) racer.speed += racerAcceleration(racer.def) * dt;
  else racer.speed -= 1500 * dt;
  if (input.brake) racer.speed -= 8200 * dt;
  if (offRoad && racer.speed > topSpeed * OFFROAD_TOP_FRACTION) racer.speed -= 6200 * dt;
  if (racer.speed > topSpeed) racer.speed -= (racer.speed - topSpeed) * Math.min(1, dt * 2.2);
  racer.speed = clampValue(racer.speed, 0, racerTopSpeed(racer.def) * 1.48);

  // Barriers at the track edge bounce you back instead of ending the race.
  if (Math.abs(racer.x) > 2.25) {
    racer.x = Math.sign(racer.x) * 2.25;
    racer.speed *= 0.86;
    racer.barrierHit = true;
  }

  const progressRate = racer.speed * (onShortcut ? 1.34 : 1);
  racer.s += progressRate * dt;
  racer.total += progressRate * dt;
  if (racer.s >= track.length) racer.s -= track.length;
  return segment;
}

export function driftTier(racer) {
  if (!racer.drifting) return 0;
  if (racer.driftCharge >= DRIFT_TIER_TWO_SECONDS) return 2;
  if (racer.driftCharge >= DRIFT_TIER_ONE_SECONDS) return 1;
  return 0;
}
