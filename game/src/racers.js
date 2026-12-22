// racers.js — the eight original carnival racers, their karts and stats.
// Stats run 1..5: top speed, acceleration, handling (drift grip) and weight
// (who wins a shoulder-to-shoulder bump).

export const RACER_ROSTER = [
  { id: "pip",    name: "Pip",    species: "Fox",    body: "#ff7a29", accent: "#ffd23f", helmet: "#e63946", skin: "#ffb37a", ears: "pointy", speed: 4, accel: 3, handling: 4, weight: 2, aggression: 0.55, blurb: "Balanced fox, loves a late drift." },
  { id: "nova",   name: "Nova",   species: "Cat",    body: "#7b5cff", accent: "#4de3ff", helmet: "#2b2d8f", skin: "#cdb4ff", ears: "pointy", speed: 3, accel: 5, handling: 5, weight: 1, aggression: 0.45, blurb: "Feather-light rocket off the line." },
  { id: "bruno",  name: "Bruno",  species: "Bear",   body: "#2e9e5b", accent: "#ffe66d", helmet: "#14532d", skin: "#b08968", ears: "round",  speed: 5, accel: 2, handling: 2, weight: 5, aggression: 0.8,  blurb: "A rolling wall with a huge top end." },
  { id: "zara",   name: "Zara",   species: "Zebra",  body: "#f4f4f8", accent: "#22223b", helmet: "#ff4d8d", skin: "#e8e8f0", ears: "mohawk", speed: 4, accel: 4, handling: 3, weight: 3, aggression: 0.65, blurb: "Stripes, nerve and perfect lines." },
  { id: "kojo",   name: "Kojo",   species: "Frog",   body: "#37d67a", accent: "#fff3b0", helmet: "#0b8457", skin: "#95d5b2", ears: "stalks", speed: 3, accel: 4, handling: 5, weight: 2, aggression: 0.35, blurb: "Hops through hairpins like puddles." },
  { id: "mira",   name: "Mira",   species: "Owl",    body: "#00a8a8", accent: "#ffd6a5", helmet: "#5a189a", skin: "#e0c3a5", ears: "tufts",  speed: 4, accel: 3, handling: 5, weight: 2, aggression: 0.4,  blurb: "Sees every shortcut before you do." },
  { id: "rex",    name: "Rex",    species: "Dino",   body: "#e63946", accent: "#ffb703", helmet: "#6a040f", skin: "#90be6d", ears: "spikes", speed: 5, accel: 3, handling: 2, weight: 4, aggression: 0.9,  blurb: "All elbows, all throttle, no brakes." },
  { id: "luna",   name: "Luna",   species: "Rabbit", body: "#ff8fab", accent: "#caf0f8", helmet: "#7209b7", skin: "#ffe5ec", ears: "long",   speed: 3, accel: 5, handling: 4, weight: 1, aggression: 0.5,  blurb: "Bounces back from anything, fast." },
];

export function racerTopSpeed(racerDef) {
  return 10100 + racerDef.speed * 420;
}

export function racerAcceleration(racerDef) {
  return 2600 + racerDef.accel * 520;
}

export function racerSteeringPower(racerDef) {
  return 1.55 + racerDef.handling * 0.22;
}

export function shuffledGridOrder(random, playerIndex) {
  const order = RACER_ROSTER.map((_, i) => i).filter((i) => i !== playerIndex);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
  }
  order.push(playerIndex); // the player starts last and fights through the field
  return order;
}
