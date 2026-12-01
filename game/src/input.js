// Input keyboard + mouse. Semua tombol lewat peta ini, bukan hard-code
// KEY_* di logika game. read() mengembalikan aksi frame ini; aksi sekali
// tekan (interact, craft, ...) hanya true di frame tombol ditekan.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';

export const UP = ['ArrowUp', 'KeyW'];
export const DOWN = ['ArrowDown', 'KeyS'];
export const LEFT = ['ArrowLeft', 'KeyA'];
export const RIGHT = ['ArrowRight', 'KeyD'];
export const CONFIRM = ['Enter', 'Space'];
export const PAUSE = ['KeyP', 'Escape'];
export const INTERACT = ['KeyE'];
export const COOK = ['KeyC'];
export const EAT_BERRY = ['KeyQ'];
export const EAT_COOKED = ['KeyF'];
export const MUTE = ['KeyM'];
export const CRAFT_AXE_KEY = ['Digit1'];
export const CRAFT_FIRE_KEY = ['Digit2'];
export const CRAFT_FENCE_KEY = ['Digit3'];

function anyIn(held, list) {
  return list.some((c) => held.has(c));
}

export function createInput() {
  const held = new Set();
  const pressed = new Set();
  let mouseClicked = false;

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!held.has(e.code)) pressed.add(e.code);
    held.add(e.code);
  }
  function onKeyUp(e) {
    held.delete(e.code);
  }
  function onMouseDown() {
    mouseClicked = true;
  }
  function onBlur() {
    held.clear();
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('blur', onBlur);

  return {
    read() {
      const out = {
        up: anyIn(held, UP),
        down: anyIn(held, DOWN),
        left: anyIn(held, LEFT),
        right: anyIn(held, RIGHT),
        confirm: anyIn(pressed, CONFIRM) || mouseClicked,
        pause: anyIn(pressed, PAUSE),
        interact: anyIn(pressed, INTERACT) || mouseClicked,
        cook: anyIn(pressed, COOK),
        eatBerry: anyIn(pressed, EAT_BERRY),
        eatCooked: anyIn(pressed, EAT_COOKED),
        mute: anyIn(pressed, MUTE),
        craftAxe: anyIn(pressed, CRAFT_AXE_KEY),
        craftFire: anyIn(pressed, CRAFT_FIRE_KEY),
        craftFence: anyIn(pressed, CRAFT_FENCE_KEY),
      };
      pressed.clear();
      mouseClicked = false;
      return out;
    },
  };
}
