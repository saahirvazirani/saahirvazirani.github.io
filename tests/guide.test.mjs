import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const script = readFileSync(new URL('../agent.js', import.meta.url), 'utf8');
const home = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function setup() {
  const nodes = new Map();
  function node(selector) {
    if (!nodes.has(selector)) nodes.set(selector, {
      querySelector: node,
      addEventListener(type, callback) { this[type] = callback; },
      replaceChildren(...links) { this.links = links; },
      showModal() { this.open = true; },
    });
    return nodes.get(selector);
  }
  node('summary').textContent = 'Machine Unlearning';
  runInNewContext(script, {
    window: node('window'),
    document: {
      querySelector: node,
      getElementById: node,
      createElement: () => ({}),
      querySelectorAll: selector => selector === 'details[id]'
        ? [{ id: 'unlearning', textContent: 'Machine Unlearning and safety', querySelector: node }]
        : [],
    },
  });
  node('.guide').click();
  return node;
}

test('Byte stays anchored and searches titles and descriptions', () => {
  const node = setup();
  assert.equal(node('window').pointermove, undefined);
  assert.equal(node('#directory').open, true);
  const input = node('input');
  input.value = 'SAFETY machine';
  input.input();
  assert.equal(node('.matches').links[0].href, '#unlearning');
  input.value = 'nonexistent';
  input.input();
  assert.equal(node('.matches').links.length, 0);
  input.value = '';
  input.input();
  assert.equal(node('.matches').links.length, 5);
});

test('surprise links cover six distinct real destinations before repeating', () => {
  const node = setup();
  const links = [];
  for (let i = 0; i < 7; i++) {
    node('.shuffle').click();
    const href = node('.matches').links[0].href;
    assert.ok(home.includes('<details id="' + href.slice(1) + '"'));
    assert.notEqual(href, links.at(-1));
    links.push(href);
  }
  assert.equal(new Set(links.slice(0, 6)).size, 6);
});
