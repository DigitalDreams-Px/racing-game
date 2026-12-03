// Keyboard (and on-screen touch buttons) for the player car: arrows or WASD to drive,
// Space to brake, P or Escape to pause, R to restart, Enter to confirm on menus.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();

  function codeOf(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(codeOf(event));
    keys.add(codeOf(event));
  });
  window.addEventListener('keyup', (event) => keys.delete(codeOf(event)));
  window.addEventListener('blur', () => keys.clear());

  // Touch: two halves of the screen steer, top/bottom of the right half throttle/brake.
  let touchSteer = 0;
  let touchThrottle = 0;
  canvas.addEventListener('touchstart', (event) => {
    event.preventDefault();
    handleTouch(event);
  }, { passive: false });
  canvas.addEventListener('touchmove', (event) => {
    event.preventDefault();
    handleTouch(event);
  }, { passive: false });
  canvas.addEventListener('touchend', () => {
    touchSteer = 0;
    touchThrottle = 0;
  });

  function handleTouch(event) {
    const rect = canvas.getBoundingClientRect();
    touchSteer = 0;
    touchThrottle = 0;
    for (const t of event.touches) {
      const x = (t.clientX - rect.left) / rect.width;
      const y = (t.clientY - rect.top) / rect.height;
      if (x < 0.5) touchSteer = y < 0.5 ? -1 : 1;
      else touchThrottle = y < 0.5 ? 1 : -1;
      if (x >= 0.5 && y >= 0.5) pressed.add('Space');
    }
  }

  return {
    /** {steer -1..1, throttle -1..1, brake} for this frame; call once per frame. */
    read() {
      const left = keys.has('ArrowLeft') || keys.has('KeyA');
      const right = keys.has('ArrowRight') || keys.has('KeyD');
      const up = keys.has('ArrowUp') || keys.has('KeyW');
      const down = keys.has('ArrowDown') || keys.has('KeyS');
      const brake = keys.has('Space');
      return {
        steer: (left ? -1 : 0) + (right ? 1 : 0) + touchSteer,
        throttle: (up ? 1 : 0) + (down ? -1 : 0) + touchThrottle,
        brake,
      };
    },
    /** True once for each fresh press of an action key; call once per frame. */
    action(name) {
      const codes =
        name === ACTION_CONFIRM
          ? ['Enter', 'NumpadEnter', 'Space']
          : name === ACTION_PAUSE
            ? ['KeyP', 'Escape']
            : ['KeyR'];
      for (const code of codes) {
        if (pressed.has(code)) {
          pressed.delete(code);
          return true;
        }
      }
      return false;
    },
    /** Clear one-shot presses (after a screen change, so a stale Enter does not skip ahead). */
    clearPressed() {
      pressed.clear();
    },
  };
}
