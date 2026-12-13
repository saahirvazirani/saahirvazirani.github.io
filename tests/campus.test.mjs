import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const script = readFileSync(new URL('../campus.js', import.meta.url), 'utf8');

function visit(localStorage) {
  const nodes = new Map();
  function select(name) {
    if (!nodes.has(name)) nodes.set(name, {
      dataset: {},
      classList: { toggle(key, value) { this[key] = value; } },
      addEventListener(type, fn) { this[type] = fn; },
      setAttribute(key, value) { this[key] = value; },
      replaceWith(node) { nodes.set('.jersey-proof', node); },
    });
    return nodes.get(name);
  }
  select('.jersey').textContent = 'it exists';
  select('.theme-toggle').click = () => {};
  runInNewContext(script, {
    document: { querySelector: select, documentElement: select('html'), createElement: select },
    localStorage, window: {}, MutationObserver: class { observe() {} },
    setTimeout() {}, clearTimeout() {},
  });
  return select;
}

test('three distinct discoveries unlock the suit and remember the visitor’s choice', () => {
  const storage = { getItem(key) { return this[key]; }, setItem(key, value) { this[key] = value; } };
  const page = visit(storage);
  page('.clue').click();
  assert.match(page('.helper-secret-hint').textContent, /moon/);
  page('.sky').click();
  page('.sky').click();
  page('.bells').click();
  assert.equal(page('.costume').hidden, true);
  page('.jersey-proof').click();
  assert.equal(visit(storage)('.guide').classList.suited, true);
  page('.costume').click();
  const returning = visit(storage);
  assert.equal(returning('.guide').classList.suited, false);
  assert.equal(returning('.costume').hidden, false);
});

test('campus works with blocked storage and no audio support', () => {
  const page = visit(undefined);
  page('.bells').click();
  assert.equal(page('.chime').textContent, '♪');
  assert.equal(page('.progress').textContent, '1 / 3 secrets found');
});

test('malformed saved progress cannot break the hunt or unlock the suit', () => {
  for (const found of ['sky bells jersey', { includes: true }, [null, 'unknown']]) {
    const page = visit({ getItem: () => JSON.stringify({ found, suited: true }) });
    assert.equal(page('.progress').textContent, '0 / 3 secrets found');
    assert.equal(page('.guide').classList.suited, false);
    page('.sky').click();
    assert.equal(page('.progress').textContent, '1 / 3 secrets found');
  }
});
