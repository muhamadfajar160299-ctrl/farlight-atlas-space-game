// input.js — keyboard and mouse, the game's only two controls. Keys are
// tracked as a held set so the ship can thrust diagonally; the mouse sets
// a waypoint or fires the scan button. Nothing here knows about the ship:
// it only reports what the player is doing this frame.

export function makeInput() {
  return {
    keys: new Set(),
    // Waypoint in world coordinates, set by a click on the starfield.
    clickPoint: null,
    // True for one frame when the player asks for a scan.
    scanPressed: false,
    // True for one frame when the player asks to brake.
    brakeHeld: false,
  };
}

export function attachInput(input, canvas, toWorld) {
  const KEYMAP = {
    ArrowUp: "up", KeyW: "up",
    ArrowDown: "down", KeyS: "down",
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right",
  };

  window.addEventListener("keydown", (e) => {
    if (KEYMAP[e.key] || e.code in KEYMAP) {
      input.keys.add(KEYMAP[e.code] || KEYMAP[e.key]);
      e.preventDefault();
    }
    if (e.code === "Space") {
      input.brakeHeld = true;
      e.preventDefault();
    }
    if (e.code === "KeyE") input.scanPressed = true;
  });
  window.addEventListener("keyup", (e) => {
    input.keys.delete(KEYMAP[e.code] || KEYMAP[e.key]);
    if (e.code === "Space") input.brakeHeld = false;
  });

  canvas.addEventListener("mousedown", (e) => {
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    input.clickPoint = toWorld(px, py);
  });

  return input;
}

// The held-key state the physics step reads.
export function readKeys(input) {
  return {
    up: input.keys.has("up"),
    down: input.keys.has("down"),
    left: input.keys.has("left"),
    right: input.keys.has("right"),
    brake: input.brakeHeld,
  };
}
