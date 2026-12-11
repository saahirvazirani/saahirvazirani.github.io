import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGrid, findPath } from '../agent-path.mjs';

test('agent routes around obstacles without crossing them', () => {
  const grid = makeGrid([{ left: 40, right: 60, top: 0, bottom: 70 }], 100, 100, 10, 14000, 0);
  const path = findPath(grid, { x: 5, y: 5 }, { x: 95, y: 5 });
  assert.ok(path.length > 10);
  assert.ok(path.some(p => p.y >= 70));
  for (const p of path) assert.equal(grid.blocked[Math.floor(p.y / 10) * grid.cols + Math.floor(p.x / 10)], 0);
});
test('agent handles fully blocked and unreachable destinations', () => {
  const closed = makeGrid([{ left: 0, right: 100, top: 0, bottom: 100 }], 100, 100, 10, 14000, 0);
  assert.deepEqual(findPath(closed, { x: 5, y: 5 }, { x: 95, y: 95 }), []);
  const divided = makeGrid([{ left: 40, right: 60, top: 0, bottom: 100 }], 100, 100, 10, 14000, 0);
  const route = findPath(divided, { x: 5, y: 5 }, { x: 95, y: 95 });
  assert.ok(route.every(p => p.x < 40));
});
test('grid has bounded allocation and ignores offscreen obstacles', () => {
  const grid = makeGrid([], 1, 100000, 10, 1000);
  assert.ok(grid.blocked.length <= 1000);
  const clean = makeGrid([{ left: -100, right: -50, top: 0, bottom: 20 }], 100, 100, 10, 1000, 0);
  assert.equal(clean.blocked.reduce((a, b) => a + b, 0), 0);
});
