// input-controls.js — keyboard, mouse and gamepad driving input.
// Keyboard: arrows/WASD steer and pedal, Shift drifts, Space/E uses an item,
// P or Esc pauses, M mutes. Mouse clicks menus and can steer by holding a
// side of the screen. A gamepad's left stick and triggers drive too.

export class InputControls {
  constructor(canvas, onPress) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false };
    this.onPress = onPress;
    this.canvas = canvas;
    window.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
      if (!event.repeat) this.onPress(key);
      this.keys.add(key);
    });
    window.addEventListener("keyup", (event) => this.keys.delete(event.key.toLowerCase()));
    canvas.addEventListener("pointermove", (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    });
    canvas.addEventListener("pointerdown", (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
      this.mouse.down = true;
      this.onPress("click");
    });
    window.addEventListener("pointerup", () => { this.mouse.down = false; });
  }

  gamepadState() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad) continue;
      return {
        steer: Math.abs(pad.axes[0] || 0) > 0.18 ? pad.axes[0] : 0,
        accelerate: !!(pad.buttons[7]?.pressed || pad.buttons[0]?.pressed),
        brake: !!(pad.buttons[6]?.pressed || pad.buttons[1]?.pressed),
        drift: !!(pad.buttons[4]?.pressed || pad.buttons[5]?.pressed),
        item: !!(pad.buttons[2]?.pressed || pad.buttons[3]?.pressed),
      };
    }
    return null;
  }

  drivingState(allowMouseSteer) {
    const pad = this.gamepadState();
    let steer = 0;
    if (this.keys.has("arrowleft") || this.keys.has("a")) steer -= 1;
    if (this.keys.has("arrowright") || this.keys.has("d")) steer += 1;
    if (allowMouseSteer && this.mouse.down) {
      steer = this.mouse.x < this.canvas.width * 0.42 ? -1 : this.mouse.x > this.canvas.width * 0.58 ? 1 : 0;
    }
    if (pad && pad.steer) steer = pad.steer;
    return {
      steer,
      accelerate: this.keys.has("arrowup") || this.keys.has("w") || !!(pad && pad.accelerate),
      brake: this.keys.has("arrowdown") || this.keys.has("s") || !!(pad && pad.brake),
      drift: this.keys.has("shift") || !!(pad && pad.drift),
      itemHeld: this.keys.has(" ") || this.keys.has("e") || !!(pad && pad.item),
    };
  }
}

export const CONTROL_HELP_LINES = [
  "Drive: Arrow keys or WASD",
  "Drift: hold Shift while steering, release for a mini-turbo",
  "Item: Space or E      Pause: P or Esc      Mute: M",
  "Mouse: click menus, hold left/right side to steer",
  "Gamepad: stick steers, triggers pedal, bumpers drift",
];
