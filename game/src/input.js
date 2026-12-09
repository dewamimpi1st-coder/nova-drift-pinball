// Nova Drift Pinball: input. Keyboard and mouse both drive the game, and
// the module keeps the raw device state separate from what the game does
// with it: the game loop reads `pressed.left` and friends, and this module
// only tracks which keys and buttons are down.

export function makeInput() {
  return {
    left: false,
    right: false,
    plunger: false,
    plungerPower: 0,
    charging: false,
    nudgeLeft: false,
    nudgeRight: false,
    pausePressed: false,
    mutePressed: false,
    restartPressed: false,
    anyKey: false,
    mouseX: 0,
    mouseY: 0,
  };
}

// Wire the keyboard and the canvas mouse to the input state. `canvas` is the
// playfield canvas; `onFirstGesture` runs once, so the game can start audio.
export function bindInput(input, canvas, onFirstGesture) {
  let gestured = false;
  const gesture = function () {
    if (!gestured) {
      gestured = true;
      if (onFirstGesture) {
        onFirstGesture();
      }
    }
  };
  const down = function (event) {
    gesture();
    input.anyKey = true;
    const key = event.key;
    if (key === 'z' || key === 'Z' || key === 'ArrowLeft') {
      input.left = true;
      event.preventDefault();
    } else if (key === '/' || key === 'ArrowRight' || key === 'Shift') {
      input.right = true;
      event.preventDefault();
    } else if (key === ' ' || key === 'ArrowDown') {
      input.plunger = true;
      input.charging = true;
      event.preventDefault();
    } else if (key === 'a' || key === 'A') {
      input.nudgeLeft = true;
    } else if (key === 'd' || key === 'D') {
      input.nudgeRight = true;
    } else if (key === 'p' || key === 'P') {
      input.pausePressed = true;
    } else if (key === 'm' || key === 'M') {
      input.mutePressed = true;
    } else if (key === 'r' || key === 'R' || key === 'Enter') {
      input.restartPressed = true;
    }
  };
  const up = function (event) {
    const key = event.key;
    if (key === 'z' || key === 'Z' || key === 'ArrowLeft') {
      input.left = false;
    } else if (key === '/' || key === 'ArrowRight' || key === 'Shift') {
      input.right = false;
    } else if (key === ' ' || key === 'ArrowDown') {
      input.plunger = false;
      input.charging = false;
    } else if (key === 'a' || key === 'A') {
      input.nudgeLeft = false;
    } else if (key === 'd' || key === 'D') {
      input.nudgeRight = false;
    }
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  // Mouse: the left half of the table fires the left flipper, the right half
  // the right one; holding on the plunger lane charges the plunger.
  const toLocal = function (event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 800,
    };
  };
  canvas.addEventListener('mousedown', function (event) {
    gesture();
    const pos = toLocal(event);
    input.mouseX = pos.x;
    input.mouseY = pos.y;
    if (pos.x > 545 && pos.y > 500) {
      // The plunger lane, in logical space, is the table's bottom-right.
      input.plunger = true;
      input.charging = true;
    } else if (pos.x < 310) {
      input.left = true;
    } else {
      input.right = true;
    }
  });
  window.addEventListener('mouseup', function () {
    input.left = false;
    input.right = false;
    input.plunger = false;
    input.charging = false;
  });
  canvas.addEventListener('mousemove', function (event) {
    const pos = toLocal(event);
    input.mouseX = pos.x;
    input.mouseY = pos.y;
  });
  canvas.addEventListener('contextmenu', function (event) {
    event.preventDefault();
  });
}

// One-shot flags (pause, mute, restart) are consumed by the game loop, so a
// held key does not fire them every frame.
export function consumeFlag(input, name) {
  const value = input[name];
  input[name] = false;
  return value;
}
