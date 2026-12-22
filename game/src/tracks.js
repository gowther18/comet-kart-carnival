// tracks.js — four original circuits built from road sections.
// Each section is [enter, hold, leave, curve, hillHeight]: the road eases into
// a curve, holds it, eases out, and climbs or drops to the section height.

import { easeInOut, lerpValue } from "./seeded-random.js";

export const SEGMENT_LENGTH = 200;
export const ROAD_WIDTH = 2200;
export const DRAW_SEGMENTS = 78;
export const CAMERA_HEIGHT = 1180;
export const CAMERA_DEPTH = 0.86;
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
export const RACE_LAPS = 3;

export const TRACK_CATALOG = [
  {
    id: "coral-coast", name: "Coral Coast", tagline: "Beach straights, palm slaloms and a lighthouse hairpin.",
    difficulty: "Easy", laps: RACE_LAPS, decor: "palm", skyTop: "#3aa7e0", skyBottom: "#cdeffd",
    sun: "#fff3b0", far: "#5b8e7d", near: "#2e7d5b", groundA: "#f2d492", groundB: "#eac97e",
    roadA: "#5b5f77", roadB: "#52566e", rumbleA: "#e63946", rumbleB: "#f8f9fa", lane: "#ffe66d",
    fog: "#bfe9f7", accent: "#ff7a29", musicRoot: 262, musicScale: [0, 2, 4, 7, 9],
    sections: [
      [25, 25, 25, 0, 0], [30, 30, 30, 2, 600], [25, 25, 25, -3, 0], [20, 20, 20, 0, 900],
      [30, 30, 30, 4, 300], [25, 25, 25, -2, 1200], [20, 20, 20, 0, 0], [30, 30, 30, -4, 500],
      [25, 25, 25, 3, 0], [20, 20, 20, 0, 0],
    ],
    shortcut: { from: 0.55, to: 0.66, side: 1, name: "Pier Shortcut" },
  },
  {
    id: "neon-nebula", name: "Neon Nebula", tagline: "A crystal causeway looping past a ringed planet.",
    difficulty: "Medium", laps: RACE_LAPS, decor: "crystal", skyTop: "#12002e", skyBottom: "#4a0e6e",
    sun: "#f9c5d5", far: "#2b1055", near: "#3d1a78", groundA: "#241243", groundB: "#2b1650",
    roadA: "#2e2a4f", roadB: "#282444", rumbleA: "#00e5ff", rumbleB: "#ff4dff", lane: "#80ffdb",
    fog: "#3a1466", accent: "#00e5ff", musicRoot: 220, musicScale: [0, 3, 5, 7, 10],
    sections: [
      [22, 22, 22, 0, 0], [26, 26, 26, -4, 900], [22, 22, 22, 3, 1800], [18, 18, 18, 0, 600],
      [28, 28, 28, 5, 1400], [22, 22, 22, -5, 200], [20, 20, 20, 2, 1600], [26, 26, 26, -3, 400],
      [20, 20, 20, 4, 0], [18, 18, 18, 0, 0],
    ],
    shortcut: { from: 0.34, to: 0.45, side: -1, name: "Wormhole Lane" },
  },
  {
    id: "ember-canyon", name: "Ember Canyon", tagline: "Sunset mesas, cactus chicanes and a canyon-rim drop.",
    difficulty: "Hard", laps: RACE_LAPS, decor: "cactus", skyTop: "#7b2d8b", skyBottom: "#ff9e5e",
    sun: "#ffd23f", far: "#9d4e3f", near: "#6e3428", groundA: "#d98a4b", groundB: "#cf7d40",
    roadA: "#6b4a3a", roadB: "#624334", rumbleA: "#ffe66d", rumbleB: "#c1443c", lane: "#fff3b0",
    fog: "#e8a06a", accent: "#ffd23f", musicRoot: 196, musicScale: [0, 2, 3, 7, 8],
    sections: [
      [20, 20, 20, 0, 0], [24, 24, 24, 5, 700], [20, 20, 20, -5, 1500], [16, 16, 16, 3, 500],
      [26, 26, 26, -4, 1900], [20, 20, 20, 6, 900], [18, 18, 18, -3, 0], [24, 24, 24, 4, 1200],
      [20, 20, 20, -6, 300], [18, 18, 18, 0, 0],
    ],
    shortcut: { from: 0.72, to: 0.82, side: 1, name: "Rim-Runner Cut" },
  },
  {
    id: "frostbite-festival", name: "Frostbite Festival", tagline: "Lantern-lit snow, pine forests and aurora skies.",
    difficulty: "Expert", laps: RACE_LAPS, decor: "pine", skyTop: "#0b2a4a", skyBottom: "#7fd8c9",
    sun: "#e0fbfc", far: "#dceef5", near: "#a8c8dc", groundA: "#eef6fb", groundB: "#e2eef6",
    roadA: "#7d8aa5", roadB: "#72809c", rumbleA: "#e63946", rumbleB: "#ffffff", lane: "#caf0f8",
    fog: "#cfe8f2", accent: "#ff4d8d", musicRoot: 294, musicScale: [0, 2, 4, 6, 9],
    sections: [
      [20, 20, 20, 0, 0], [24, 24, 24, -5, 800], [18, 18, 18, 5, 1600], [22, 22, 22, -3, 400],
      [18, 18, 18, 6, 1400], [24, 24, 24, -6, 200], [16, 16, 16, 2, 1800], [22, 22, 22, -4, 600],
      [20, 20, 20, 5, 0], [18, 18, 18, 0, 0],
    ],
    shortcut: { from: 0.16, to: 0.27, side: -1, name: "Frozen Lake Cut" },
  },
];

function addSegment(segments, curve, y1, y2) {
  const index = segments.length;
  segments.push({
    index, curve,
    p1: { world: { x: 0, y: y1, z: index * SEGMENT_LENGTH }, camera: {}, screen: {} },
    p2: { world: { x: 0, y: y2, z: (index + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
    decor: null, itemRow: false, boostLane: null, coinLane: null, shortcutSide: 0, fog: 0, clip: 0,
  });
}

function addRoadSection(segments, enter, hold, leave, curve, height) {
  const startY = segments.length ? segments[segments.length - 1].p2.world.y : 0;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, easeInOut(0, curve, n / enter),
      lerpValue(startY, height, n / total), lerpValue(startY, height, (n + 1) / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve,
      lerpValue(startY, height, (enter + n) / total), lerpValue(startY, height, (enter + n + 1) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, easeInOut(curve, 0, n / leave),
      lerpValue(startY, height, (enter + hold + n) / total),
      lerpValue(startY, height, (enter + hold + n + 1) / total));
  }
}

export function buildTrack(trackDef) {
  const segments = [];
  for (const [enter, hold, leave, curve, height] of trackDef.sections) {
    addRoadSection(segments, enter, hold, leave, curve, height);
  }
  const count = segments.length;
  const itemRows = [0.14, 0.38, 0.62, 0.86].map((f) => Math.floor(f * count));
  const boostRows = [0.26, 0.5, 0.74, 0.95].map((f) => Math.floor(f * count));
  segments.forEach((segment, i) => {
    if (itemRows.includes(i)) segment.itemRow = true;
    const boostAt = boostRows.indexOf(i);
    if (boostAt >= 0) segment.boostLane = [-0.5, 0.5, 0, -0.5][boostAt];
    if (i % 17 === 8) segment.coinLane = [-0.55, 0, 0.55][Math.floor(i / 17) % 3];
    const frac = i / count;
    if (frac >= trackDef.shortcut.from && frac <= trackDef.shortcut.to) {
      segment.shortcutSide = trackDef.shortcut.side;
    }
    if (i > 6 && i % 5 === 0) {
      segment.decor = { type: trackDef.decor, side: (i / 5) % 2 === 0 ? -1 : 1, offset: 1.9 + ((i * 37) % 10) / 6 };
    }
    if (i % 64 === 32) segment.decor = { type: "billboard", side: i % 128 === 32 ? -1 : 1, offset: 2.6 };
    if (i % 16 === 8) segment.decor = { type: "flag", side: i % 32 === 8 ? -1 : 1, offset: 1.55 };
  });
  // Start/finish straight gets grandstands on both sides.
  for (const i of [2, 4, count - 4, count - 2]) {
    segments[i].decor = { type: "grandstand", side: i % 4 === 2 ? -1 : 1, offset: 3.1 };
  }
  return {
    def: trackDef, segments, count,
    length: count * SEGMENT_LENGTH,
    itemRows, boostRows,
    minimap: buildMinimapPoints(segments),
  };
}

function buildMinimapPoints(segments) {
  let heading = -Math.PI / 2, x = 0, y = 0;
  const points = [];
  for (const segment of segments) {
    heading += segment.curve * 0.0072;
    x += Math.cos(heading); y += Math.sin(heading);
    points.push({ x, y });
  }
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const scale = 1 / Math.max(maxX - minX, maxY - minY, 1);
  return points.map((p) => ({ x: (p.x - minX) * scale, y: (p.y - minY) * scale }));
}

export function segmentAt(track, position) {
  const wrapped = ((position % track.length) + track.length) % track.length;
  return track.segments[Math.floor(wrapped / SEGMENT_LENGTH) % track.count];
}

export function trackCurveAhead(track, position, segmentsAhead) {
  const base = segmentAt(track, position).index;
  let sum = 0;
  for (let i = 0; i < segmentsAhead; i++) sum += track.segments[(base + i) % track.count].curve;
  return sum / segmentsAhead;
}
