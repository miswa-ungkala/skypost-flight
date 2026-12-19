// Keyboard and mouse input. Arrows / WASD roll and pitch, Shift and
// Ctrl work the throttle, G and F toggle gear and flaps; moving the
// mouse steers toward the pointer and the wheel trims throttle.
// Discrete presses (Enter, P, R, digits) are queued as events.

export function makeInput(canvas) {
  const keys = new Set();
  const presses = [];
  const mouse = { x: 0.5, y: 0.5, activeUntil: 0, wheel: 0 };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!keys.has(key)) presses.push(key);
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (event.clientX - rect.left) / rect.width;
    mouse.y = (event.clientY - rect.top) / rect.height;
    mouse.activeUntil = performance.now() + 2600;
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    mouse.wheel += event.deltaY < 0 ? 0.09 : -0.09;
  }, { passive: false });
  canvas.addEventListener('mousedown', () => presses.push('enter'));

  return {
    // Continuous flight controls for this frame.
    flightControls() {
      let roll = 0;
      let pitch = 0;
      if (keys.has('arrowleft') || keys.has('a')) roll -= 1;
      if (keys.has('arrowright') || keys.has('d')) roll += 1;
      if (keys.has('arrowup') || keys.has('w')) pitch += 1;
      if (keys.has('arrowdown') || keys.has('s')) pitch -= 1;
      if (roll === 0 && pitch === 0 && performance.now() < mouse.activeUntil) {
        roll = clampInput((mouse.x - 0.5) * 2.6);
        pitch = clampInput((0.5 - mouse.y) * 2.4);
      }
      let throttleDelta = 0;
      if (keys.has('shift')) throttleDelta += 1;
      if (keys.has('control')) throttleDelta -= 1;
      if (mouse.wheel !== 0) {
        throttleDelta += mouse.wheel * 6;
        mouse.wheel = 0;
      }
      return { roll, pitch, throttleDelta };
    },
    // One-shot key presses since the last frame.
    takePresses() {
      return presses.splice(0, presses.length);
    },
  };
}

function clampInput(v) {
  return Math.max(-1, Math.min(1, v));
}
