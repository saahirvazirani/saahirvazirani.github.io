export function advance(state, target, seconds) {
  // Exact critically damped spring: stable across frame rates, no position snapping.
  const dt = Math.max(0, Math.min(seconds, .05)), omega = 4;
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
