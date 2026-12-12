// Input for Lantern Deep: WASD / arrow keys to walk, Shift to hurry,
// mouse to lean the lantern and click to chalk a mark on the floor.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false,     // one-frame edge, consumed by the game loop
    pressed: new Set(), // one-frame key edges, consumed by the game loop
    axis() {
      let x = 0;
      let y = 0;
      if (keys.has("arrowleft") || keys.has("a")) x -= 1;
      if (keys.has("arrowright") || keys.has("d")) x += 1;
      if (keys.has("arrowup") || keys.has("w")) y -= 1;
      if (keys.has("arrowdown") || keys.has("s")) y += 1;
      const len = Math.hypot(x, y);
      return len ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    sprinting() {
      return keys.has("shift");
    },
    consume() {
      input.clicked = false;
      input.pressed.clear();
    },
  };

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      event.preventDefault();
    }
    if (!keys.has(key)) input.pressed.add(key);
    keys.add(key);
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());

  canvas.addEventListener("pointermove", (event) => {
    input.mouseX = event.clientX;
    input.mouseY = event.clientY;
  });
  canvas.addEventListener("pointerdown", (event) => {
    input.mouseX = event.clientX;
    input.mouseY = event.clientY;
    input.mouseDown = true;
    input.clicked = true;
  });
  window.addEventListener("pointerup", () => { input.mouseDown = false; });

  return input;
}
