// items.js — the ten pickup items, their icons and comeback-weighted grants.
// Trailing racers draw stronger items, so a race is never decided early.

export const ITEM_CATALOG = [
  { id: "comet",   name: "Comet Dash",    icon: "comet",   color: "#ff9f1c", blurb: "A long, fiery boost." },
  { id: "mini",    name: "Mini Turbo",    icon: "flame",   color: "#ffd23f", blurb: "A short, sharp boost." },
  { id: "bubble",  name: "Bubble Shield", icon: "bubble",  color: "#4de3ff", blurb: "Blocks the next hit." },
  { id: "seeker",  name: "Seeker Sprocket", icon: "gear",  color: "#c77dff", blurb: "Hunts the kart ahead." },
  { id: "oil",     name: "Oil Puddle",    icon: "drop",    color: "#3a3a5e", blurb: "Drop a slippery trap." },
  { id: "bomb",    name: "Bounce Bomb",   icon: "bomb",    color: "#e63946", blurb: "Lobs a bouncing blast." },
  { id: "magnet",  name: "Coin Magnet",   icon: "magnet",  color: "#ef476f", blurb: "Pulls in nearby coins." },
  { id: "storm",   name: "Storm Zap",     icon: "bolt",    color: "#ffe66d", blurb: "Zaps everyone ahead." },
  { id: "ghost",   name: "Ghost Veil",    icon: "ghost",   color: "#caf0f8", blurb: "Untouchable and quicker." },
  { id: "giant",   name: "Giant Wheels",  icon: "wheel",   color: "#80ed99", blurb: "Huge, fast, flattening." },
];

export function itemById(id) {
  return ITEM_CATALOG.find((item) => item.id === id) || ITEM_CATALOG[0];
}

// place is 1..8. Leaders get defence and small boosts; the back of the field
// gets the race-changing items, which is what makes comebacks happen.
export function grantItemForPlace(place, random) {
  const table = place <= 2
    ? ["mini", "bubble", "oil", "mini", "bubble", "magnet"]
    : place <= 4
      ? ["comet", "seeker", "bubble", "bomb", "mini", "ghost", "oil"]
      : place <= 6
        ? ["comet", "seeker", "bomb", "ghost", "giant", "magnet", "comet"]
        : ["storm", "giant", "comet", "seeker", "ghost", "storm", "comet"];
  return table[Math.floor(random() * table.length)];
}

export function drawItemIcon(ctx, icon, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = "rgba(16,18,46,.85)";
  ctx.lineWidth = Math.max(2, size * 0.07);
  const s = size;
  if (icon === "flame" || icon === "comet") {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.55);
    ctx.quadraticCurveTo(s * 0.5, -s * 0.05, s * 0.28, s * 0.35);
    ctx.quadraticCurveTo(s * 0.12, s * 0.6, 0, s * 0.6);
    ctx.quadraticCurveTo(-s * 0.12, s * 0.6, -s * 0.28, s * 0.35);
    ctx.quadraticCurveTo(-s * 0.5, -s * 0.05, 0, -s * 0.55);
    ctx.fill(); ctx.stroke();
    if (icon === "comet") {
      ctx.strokeStyle = color; ctx.lineWidth = s * 0.12;
      for (const off of [-0.3, 0, 0.3]) {
        ctx.beginPath(); ctx.moveTo(off * s, s * 0.55); ctx.lineTo(off * s * 1.6, s * 0.95); ctx.stroke();
      }
    }
  } else if (icon === "bubble") {
    ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.52, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1; ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.9)";
    ctx.beginPath(); ctx.arc(-s * 0.18, -s * 0.2, s * 0.13, 0, Math.PI * 2); ctx.fill();
  } else if (icon === "gear") {
    for (let i = 0; i < 8; i++) {
      ctx.save(); ctx.rotate((i / 8) * Math.PI * 2);
      ctx.fillRect(-s * 0.11, -s * 0.58, s * 0.22, s * 0.3); ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, 0, s * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#10142e";
    ctx.beginPath(); ctx.arc(0, 0, s * 0.16, 0, Math.PI * 2); ctx.fill();
  } else if (icon === "drop") {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.6);
    ctx.quadraticCurveTo(s * 0.48, s * 0.1, s * 0.34, s * 0.38);
    ctx.quadraticCurveTo(0, s * 0.66, -s * 0.34, s * 0.38);
    ctx.quadraticCurveTo(-s * 0.48, s * 0.1, 0, -s * 0.6);
    ctx.fill(); ctx.stroke();
  } else if (icon === "bomb") {
    ctx.beginPath(); ctx.arc(0, s * 0.12, s * 0.46, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = s * 0.1;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.32); ctx.quadraticCurveTo(s * 0.3, -s * 0.62, s * 0.48, -s * 0.5); ctx.stroke();
    ctx.fillStyle = "#ffe66d";
    ctx.beginPath(); ctx.arc(s * 0.5, -s * 0.5, s * 0.14, 0, Math.PI * 2); ctx.fill();
  } else if (icon === "magnet") {
    ctx.lineWidth = s * 0.3; ctx.strokeStyle = color;
    ctx.beginPath(); ctx.arc(0, -s * 0.05, s * 0.36, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.36, -s * 0.05); ctx.lineTo(-s * 0.36, s * 0.42); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 0.36, -s * 0.05); ctx.lineTo(s * 0.36, s * 0.42); ctx.stroke();
    ctx.fillStyle = "#f4f4f8";
    ctx.fillRect(-s * 0.51, s * 0.28, s * 0.3, s * 0.24);
    ctx.fillRect(s * 0.21, s * 0.28, s * 0.3, s * 0.24);
  } else if (icon === "bolt") {
    ctx.beginPath();
    ctx.moveTo(s * 0.18, -s * 0.62); ctx.lineTo(-s * 0.34, s * 0.12);
    ctx.lineTo(-s * 0.02, s * 0.12); ctx.lineTo(-s * 0.2, s * 0.62);
    ctx.lineTo(s * 0.38, -s * 0.14); ctx.lineTo(s * 0.04, -s * 0.14);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (icon === "ghost") {
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(0, -s * 0.12, s * 0.42, Math.PI, 0);
    ctx.lineTo(s * 0.42, s * 0.55); ctx.lineTo(s * 0.2, s * 0.36);
    ctx.lineTo(0, s * 0.55); ctx.lineTo(-s * 0.2, s * 0.36); ctx.lineTo(-s * 0.42, s * 0.55);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#10142e";
    ctx.beginPath(); ctx.arc(-s * 0.15, -s * 0.14, s * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.15, -s * 0.14, s * 0.07, 0, Math.PI * 2); ctx.fill();
  } else if (icon === "wheel") {
    ctx.beginPath(); ctx.arc(0, 0, s * 0.54, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#10142e";
    ctx.beginPath(); ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f4f4f8";
    ctx.beginPath(); ctx.arc(0, 0, s * 0.15, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
