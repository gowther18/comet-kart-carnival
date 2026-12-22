// seeded-random.js — deterministic randomness and small maths helpers.
// Every race, item grant and decoration uses a seeded generator, so a given
// seed always produces the same race and the same screenshots.

export function makeSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clampValue(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

export function lerpValue(a, b, t) {
  return a + (b - a) * t;
}

export function easeInOut(a, b, t) {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

export function wrapDistance(delta, length) {
  let d = delta % length;
  if (d > length / 2) d -= length;
  if (d < -length / 2) d += length;
  return d;
}

export function formatRaceTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--.-";
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10);
  return minutes + ":" + String(whole).padStart(2, "0") + "." + tenth;
}

export function ordinalPlace(place) {
  if (place === 1) return "1st";
  if (place === 2) return "2nd";
  if (place === 3) return "3rd";
  return place + "th";
}
