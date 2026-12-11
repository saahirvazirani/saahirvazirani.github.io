import test from 'node:test';
import assert from 'node:assert/strict';
import { advance } from '../helper-motion.mjs';
test('helper moves continuously without overshoot or target snaps', () => {
  let s = { x: 0, y: 0, vx: 0, vy: 0 };
  for (let i = 0; i < 240; i++) {
    const next = advance(s, { x: 100, y: 100 }, 1 / 60);
    assert.ok(next.x >= s.x && next.x <= 100);
    assert.ok(next.x - s.x < 4);
    s = next;
  }
  assert.ok(Math.abs(s.x - 100) < .01);
  const changed = advance(s, { x: -100, y: 50 }, 1 / 60);
  assert.ok(Math.abs(changed.x - s.x) < 2);
});
