export function advance(state, target, seconds) {
  // Exact critically damped spring: stable across frame rates, no position snapping.
  const dt = Math.max(0, Math.min(seconds, .05)), omega = 6;
  const decay = Math.exp(-omega * dt);
  const next = {};
  for (const axis of ['x', 'y']) {
    const velocity = axis === 'x' ? 'vx' : 'vy';
    const offset = state[axis] - target[axis];
    const temp = (state[velocity] + omega * offset) * dt;
    next[axis] = target[axis] + (offset + temp) * decay;
    next[velocity] = (state[velocity] - omega * temp) * decay;
  }
  return next;
}

export function targetForPointer(pointer, page, viewport) {
  const leftGap = Math.max(0, page.left);
  const rightGap = Math.max(0, viewport.width - page.right);
  const hasLeftGutter = leftGap >= 72;
  const hasRightGutter = rightGap >= 72;
  let x;

  if (hasLeftGutter && hasRightGutter) {
    x = pointer.x < (page.left + page.right) / 2 ? page.left / 2 : (page.right + viewport.width) / 2;
  } else if (hasLeftGutter) {
    x = page.left / 2;
  } else if (hasRightGutter) {
    x = (page.right + viewport.width) / 2;
  } else {
    x = pointer.x < viewport.width / 2 ? 36 : viewport.width - 36;
  }

  return {
    x: Math.max(36, Math.min(viewport.width - 36, x)),
    y: Math.max(54, Math.min(viewport.height - 60, pointer.y)),
  };
}

export function clampState(state, viewport) {
  return {
    x: Math.max(36, Math.min(viewport.width - 36, state.x)),
    y: Math.max(54, Math.min(viewport.height - 60, state.y)),
    vx: 0,
    vy: 0,
  };
}
