import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, clampState, targetForPointer } from '../helper-motion.mjs';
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

test('helper responds promptly to a new pointer target', () => {
  const next = advance(
    { x: 0, y: 0, vx: 0, vy: 0 },
    { x: 100, y: 100 },
    1 / 60,
  );
  assert.ok(next.x > 0.3);
});

test('helper tracks the pointer along the nearest page gutter', () => {
  const page = { left: 300, right: 900 };
  const viewport = { width: 1200, height: 800 };

  assert.deepEqual(
    targetForPointer({ x: 420, y: 240 }, page, viewport),
    { x: 150, y: 240 },
  );
  assert.deepEqual(
    targetForPointer({ x: 780, y: 760 }, page, viewport),
    { x: 1050, y: 740 },
  );
});

test('helper stays inside the viewport when the page has no side gutters', () => {
  assert.deepEqual(
    targetForPointer({ x: 240, y: 0 }, { left: 20, right: 300 }, { width: 320, height: 500 }),
    { x: 284, y: 54 },
  );
  assert.deepEqual(
    targetForPointer({ x: 80, y: 300 }, { left: 20, right: 300 }, { width: 320, height: 500 }),
    { x: 36, y: 300 },
  );
});

test('helper remains visible immediately after a viewport resize', () => {
  assert.deepEqual(
    clampState({ x: 1162, y: 740, vx: 42, vy: 12 }, { width: 375, height: 667 }),
    { x: 339, y: 607, vx: 0, vy: 0 },
  );
});
