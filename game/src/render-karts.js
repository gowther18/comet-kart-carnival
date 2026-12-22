// render-karts.js — every kart and driver is drawn from vector shapes:
// fat rear tyres, spoiler, exhausts, helmet, ears and a race number, each
// racer in its own colours so the field reads at a glance in a screenshot.

export function drawKart(ctx, racer, centerX, bottomY, width, time) {
  const def = racer.def;
  const scale = width / 330;
  const height = width * 0.82;
  const bounce = racer.speed > 300 ? Math.sin(time * 26 + racer.gridSlot * 2.1) * 2.2 * scale * Math.min(1, racer.speed / 9000) : 0;
  const tilt = (racer.steerVisual || 0) * 0.09 + (racer.drifting ? (racer.driftDirection || 0) * 0.16 : 0);
  ctx.save();
  ctx.translate(centerX, bottomY + bounce);
  ctx.rotate(tilt);
  if (racer.spinTime > 0) ctx.rotate(Math.sin(racer.spinAngle) * 0.5);
  if (racer.ghostTime > 0) ctx.globalAlpha = 0.55;
  const giant = racer.giantTime > 0 ? 1.28 : racer.shrinkTime > 0 ? 0.68 : 1;
  ctx.scale(giant, giant);

  // Ground shadow.
  ctx.fillStyle = "rgba(10,12,35,.38)";
  ctx.beginPath();
  ctx.ellipse(0, -4 * scale, width * 0.52, height * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  const wheelW = width * 0.2, wheelH = height * 0.42;
  for (const side of [-1, 1]) {
    const wx = side * width * 0.4;
    ctx.fillStyle = "#17182b";
    roundRect(ctx, wx - wheelW / 2, -wheelH, wheelW, wheelH, wheelW * 0.32);
    ctx.fill();
    ctx.fillStyle = "#3c3f58";
    roundRect(ctx, wx - wheelW * 0.32, -wheelH * 0.92, wheelW * 0.64, wheelH * 0.84, wheelW * 0.24);
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.arc(wx, -wheelH * 0.42, wheelW * 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Tyre tread marks.
    ctx.strokeStyle = "rgba(255,255,255,.25)";
    ctx.lineWidth = Math.max(1, 2.4 * scale);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(wx - wheelW * 0.36, -wheelH * (0.78 - i * 0.24));
      ctx.lineTo(wx + wheelW * 0.36, -wheelH * (0.78 - i * 0.24));
      ctx.stroke();
    }
  }

  // Kart body: wide rear deck, side pods and a nose cone peeking ahead.
  ctx.fillStyle = shade(def.body, -28);
  ctx.beginPath();
  ctx.moveTo(-width * 0.34, -height * 0.16);
  ctx.lineTo(-width * 0.26, -height * 0.52);
  ctx.lineTo(width * 0.26, -height * 0.52);
  ctx.lineTo(width * 0.34, -height * 0.16);
  ctx.quadraticCurveTo(0, -height * 0.02, -width * 0.34, -height * 0.16);
  ctx.fill();
  ctx.fillStyle = def.body;
  roundRect(ctx, -width * 0.3, -height * 0.56, width * 0.6, height * 0.34, width * 0.09);
  ctx.fill();
  ctx.fillStyle = def.accent;
  roundRect(ctx, -width * 0.3, -height * 0.34, width * 0.6, height * 0.09, width * 0.04);
  ctx.fill();
  // Race number plate.
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(0, -height * 0.42, width * 0.105, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#17182b";
  ctx.lineWidth = Math.max(1.5, 3 * scale);
  ctx.stroke();
  ctx.fillStyle = "#17182b";
  ctx.font = `900 ${Math.max(9, width * 0.13)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(racer.gridSlot + 1), 0, -height * 0.415);

  // Exhaust pipes, with boost flames handled by particles plus a core glow.
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#8d99ae";
    roundRect(ctx, side * width * 0.19 - width * 0.035, -height * 0.2, width * 0.07, height * 0.13, width * 0.03);
    ctx.fill();
    if (racer.boostTime > 0) {
      const flame = height * (0.3 + 0.12 * Math.sin(time * 40 + side));
      const grad = ctx.createLinearGradient(0, -height * 0.08, 0, flame);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.35, "#4de3ff");
      grad.addColorStop(1, "rgba(255,122,41,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(side * width * 0.19 - width * 0.045, -height * 0.08);
      ctx.lineTo(side * width * 0.19 + width * 0.045, -height * 0.08);
      ctx.lineTo(side * width * 0.19, flame);
      ctx.fill();
    }
  }

  // Seat, driver torso and arms on the wheel.
  ctx.fillStyle = "#23233d";
  roundRect(ctx, -width * 0.17, -height * 0.78, width * 0.34, height * 0.34, width * 0.08);
  ctx.fill();
  ctx.fillStyle = def.accent;
  roundRect(ctx, -width * 0.13, -height * 0.74, width * 0.26, height * 0.26, width * 0.07);
  ctx.fill();
  ctx.strokeStyle = def.skin;
  ctx.lineWidth = Math.max(2, width * 0.055);
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * width * 0.11, -height * 0.68);
    ctx.quadraticCurveTo(side * width * 0.24, -height * 0.6, side * width * 0.17, -height * 0.52);
    ctx.stroke();
  }

  drawDriverHead(ctx, def, width, height, scale);

  // Rear spoiler on two struts, in the accent colour.
  ctx.fillStyle = "#23233d";
  ctx.fillRect(-width * 0.2, -height * 0.66, width * 0.045, height * 0.16);
  ctx.fillRect(width * 0.155, -height * 0.66, width * 0.045, height * 0.16);
  ctx.fillStyle = def.helmet;
  roundRect(ctx, -width * 0.36, -height * 0.72, width * 0.72, height * 0.085, width * 0.04);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.35)";
  roundRect(ctx, -width * 0.36, -height * 0.72, width * 0.72, height * 0.03, width * 0.02);
  ctx.fill();

  if (racer.shield) {
    ctx.strokeStyle = "rgba(77,227,255,.9)";
    ctx.fillStyle = "rgba(77,227,255,.16)";
    ctx.lineWidth = Math.max(2, 4 * scale);
    ctx.beginPath();
    ctx.arc(0, -height * 0.46, width * 0.58, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  if (racer.spinTime > 0) drawSpinStars(ctx, width, height, time);
  ctx.restore();
}

function drawDriverHead(ctx, def, width, height, scale) {
  const headR = width * 0.145;
  const headY = -height * 0.88;
  // Ears first, behind the helmet: each species keeps its silhouette.
  ctx.fillStyle = def.skin;
  ctx.strokeStyle = "rgba(16,18,46,.5)";
  ctx.lineWidth = Math.max(1, 2 * scale);
  for (const side of [-1, 1]) {
    const ex = side * headR * 0.72;
    if (def.ears === "pointy" || def.ears === "tufts") {
      ctx.beginPath();
      ctx.moveTo(ex - headR * 0.42, headY - headR * 0.55);
      ctx.lineTo(ex + side * headR * 0.1, headY - headR * 1.55);
      ctx.lineTo(ex + headR * 0.48, headY - headR * 0.5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (def.ears === "round") {
      ctx.beginPath(); ctx.arc(ex, headY - headR * 0.85, headR * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (def.ears === "long") {
      ctx.save();
      ctx.translate(ex, headY - headR * 1.25);
      ctx.rotate(side * 0.18);
      ctx.beginPath(); ctx.ellipse(0, 0, headR * 0.3, headR * 1.05, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ff8fab";
      ctx.beginPath(); ctx.ellipse(0, 0, headR * 0.15, headR * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = def.skin;
    } else if (def.ears === "stalks") {
      ctx.strokeStyle = def.skin;
      ctx.lineWidth = Math.max(2, width * 0.03);
      ctx.beginPath(); ctx.moveTo(ex * 0.6, headY - headR * 0.7); ctx.lineTo(ex, headY - headR * 1.35); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(ex, headY - headR * 1.42, headR * 0.34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#17182b";
      ctx.beginPath(); ctx.arc(ex, headY - headR * 1.42, headR * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = def.skin;
    } else if (def.ears === "spikes" || def.ears === "mohawk") {
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.moveTo(-headR * 0.3, headY - headR * 0.8);
      ctx.lineTo(0, headY - headR * 1.7);
      ctx.lineTo(headR * 0.3, headY - headR * 0.8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = def.skin;
    }
  }
  // Helmet dome with a stripe and a visor band seen from behind.
  ctx.fillStyle = def.helmet;
  ctx.beginPath();
  ctx.arc(0, headY, headR, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(headR, headY + headR * 0.55, 0, headY + headR * 0.62);
  ctx.quadraticCurveTo(-headR, headY + headR * 0.55, -headR, headY);
  ctx.fill();
  ctx.fillStyle = def.accent;
  ctx.fillRect(-headR * 0.22, headY - headR * 1.02, headR * 0.44, headR * 1.5);
  ctx.fillStyle = "rgba(255,255,255,.4)";
  ctx.beginPath();
  ctx.ellipse(-headR * 0.42, headY - headR * 0.45, headR * 0.3, headR * 0.16, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawSpinStars(ctx, width, height, time) {
  ctx.fillStyle = "#ffe66d";
  for (let i = 0; i < 3; i++) {
    const angle = time * 7 + (i / 3) * Math.PI * 2;
    const x = Math.cos(angle) * width * 0.3;
    const y = -height * 1.02 + Math.sin(angle) * height * 0.07;
    drawStar(ctx, x, y, width * 0.055);
  }
}

export function drawStar(ctx, x, y, radius) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amount), g = clamp(((n >> 8) & 255) + amount), b = clamp((n & 255) + amount);
  return `rgb(${r},${g},${b})`;
}
