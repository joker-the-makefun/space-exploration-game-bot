// Keyboard and mouse, translated into game terms. The canvas listens; the game
// reads. Keys are a set of codes held down right now; clicks are consumed once,
// so a click never fires twice. Canvas pixels become logical 1280x720 pixels
// through the same scale the renderer uses.
import { FIELD } from './config.js';

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: FIELD.width / 2, y: FIELD.height / 2, down: false },
    clicked: null,
    paused: false,
  };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === 'KeyP') input.paused = !input.paused;
    input.keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouse.down = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const point = toLogical(event);
    input.mouse.x = point.x;
    input.mouse.y = point.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = toLogical(event);
    input.mouse.x = point.x;
    input.mouse.y = point.y;
    input.mouse.down = true;
  });
  window.addEventListener('mouseup', (event) => {
    const point = toLogical(event);
    input.mouse.x = point.x;
    input.mouse.y = point.y;
    input.mouse.down = false;
    input.clicked = point;
  });
  return input;
}

/** The thrust direction from the keys held now, or null when the stick is idle. */
export function thrustFromKeys(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
  if (x === 0 && y === 0) return null;
  const length = Math.hypot(x, y);
  return { x: x / length, y: y / length };
}

/** True once for each press of the given code, then the press is spent. */
export function pressedOnce(input, code) {
  if (!input.keys.has(code)) return false;
  input.keys.delete(code);
  return true;
}

/** The last mouse click, spent on read, or null when there was none. */
export function takeClick(input) {
  const click = input.clicked;
  input.clicked = null;
  return click;
}
