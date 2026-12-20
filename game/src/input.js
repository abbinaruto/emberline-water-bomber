// Keyboard and mouse: arrows or WASD fly, R/F work the throttle, Space
// scoops and drops, the mouse steers toward its offset from centre while
// held. One-shot keys (pause, help, mute, restart, mission pick) are
// reported through a callback so main.js owns the screens.

const held = new Set();
const mouse = { down: false, x: 0.5, y: 0.5 };
let onKey = () => {};

export function bindInput(canvas, keyCallback) {
  onKey = keyCallback;
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      event.preventDefault();
    }
    if (!event.repeat) onKey(key);
    held.add(key);
  });
  window.addEventListener('keyup', (event) => held.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('pointerdown', (event) => {
    mouse.down = true;
    updateMouse(canvas, event);
    onKey('pointer');
  });
  window.addEventListener('pointerup', () => {
    mouse.down = false;
  });
  canvas.addEventListener('pointermove', (event) => updateMouse(canvas, event));
}

function updateMouse(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  mouse.x = (event.clientX - rect.left) / rect.width;
  mouse.y = (event.clientY - rect.top) / rect.height;
}

function axis(negativeKeys, positiveKeys) {
  let value = 0;
  for (const key of negativeKeys) if (held.has(key)) value -= 1;
  for (const key of positiveKeys) if (held.has(key)) value += 1;
  return value;
}

/** The stick for this frame: pitch and roll in -1..1, throttle, action. */
export function readStick() {
  let pitch = axis(['s', 'arrowdown'], ['w', 'arrowup']);
  let roll = axis(['a', 'arrowleft'], ['d', 'arrowright']);
  if (mouse.down) {
    roll += Math.max(-1, Math.min(1, (mouse.x - 0.5) * 2.6));
    pitch += Math.max(-1, Math.min(1, (0.5 - mouse.y) * 2.6));
  }
  return {
    pitch: Math.max(-1, Math.min(1, pitch)),
    roll: Math.max(-1, Math.min(1, roll)),
    throttleDelta: axis(['f'], ['r', 'shift']),
    action: held.has(' ') || held.has('enter'),
  };
}
