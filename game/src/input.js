// Keyboard and mouse, with edge-triggered actions: holding Enter never
// restarts the race twice, and a click on the title counts as a start.
export function createInput(canvas) {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    confirm: false,
    mute: false,
    restart: false,
    _keys: new Set(),
  };

  function codeToField(code) {
    switch (code) {
      case 'ArrowUp':
      case 'KeyW':
        return 'up';
      case 'ArrowDown':
      case 'KeyS':
        return 'down';
      case 'ArrowLeft':
      case 'KeyA':
        return 'left';
      case 'ArrowRight':
      case 'KeyD':
        return 'right';
      default:
        return null;
    }
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    const field = codeToField(event.code);
    if (field) input[field] = true;
    if (event.code === 'Enter' || event.code === 'Space') input.confirm = true;
    if (event.code === 'KeyM') input.mute = true;
    if (event.code === 'KeyR') input.restart = true;
    input._keys.add(event.code);
  });

  window.addEventListener('keyup', (event) => {
    const field = codeToField(event.code);
    if (field) input[field] = false;
    input._keys.delete(event.code);
  });

  canvas.addEventListener('pointerdown', () => {
    input.confirm = true;
  });

  // The main loop consumes edges once per frame.
  input.consumeEdges = function consumeEdges() {
    const edges = { confirm: input.confirm, mute: input.mute, restart: input.restart };
    input.confirm = false;
    input.mute = false;
    input.restart = false;
    return edges;
  };

  return input;
}
