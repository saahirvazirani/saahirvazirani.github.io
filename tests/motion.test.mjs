import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

const siteScript = readFileSync(new URL('../site.js', import.meta.url), 'utf8');
const themeScript = readFileSync(new URL('../theme.js', import.meta.url), 'utf8');

test('hash links open the matching detail disclosure', () => {
  const target = { tagName: 'DETAILS', open: false };
  const listeners = {};
  runInNewContext(siteScript, {
    window: {
      location: { hash: '#triage' },
      addEventListener: (name, fn) => { listeners[name] = fn; },
      IntersectionObserver: undefined,
    },
    document: {
      getElementById: id => id === 'triage' ? target : null,
      querySelectorAll: () => [],
      querySelector: () => null,
    },
    decodeURIComponent,
  });
  assert.equal(target.open, true);
  target.open = false;
  listeners.hashchange();
  assert.equal(target.open, true);
});

test('malformed hash encoding does not break initialization', () => {
  assert.doesNotThrow(() => runInNewContext(siteScript, {
    window: { location: { hash: '#%' }, addEventListener() {}, IntersectionObserver: undefined },
    document: { getElementById() {}, querySelectorAll: () => [], querySelector: () => null },
    decodeURIComponent,
  }));
});

test('safety button and keyboard phrase toggle accessible mode', () => {
  const events = {};
  const root = { dataset: {} };
  const button = {
    hidden: true,
    attrs: {},
    setAttribute(key, value) { this.attrs[key] = value; },
    addEventListener(name, fn) { events.click = fn; },
  };
  const timers = new Map();
  let timerId = 0;
  runInNewContext(siteScript, {
    window: {
      location: { hash: '' },
      addEventListener(name, fn) { events[name] = fn; },
      IntersectionObserver: undefined,
    },
    document: {
      documentElement: root,
      getElementById() {},
      querySelectorAll: () => [],
      querySelector: selector => selector === '.safety-toggle' ? button : null,
    },
    setTimeout(fn) { timers.set(++timerId, fn); return timerId; },
    clearTimeout(id) { timers.delete(id); },
    decodeURIComponent,
  });
  assert.equal(button.hidden, false);
  assert.equal(button.textContent, 'Explore AI safety mode');
  assert.equal(button.attrs['aria-pressed'], 'false');
  for (const key of 'ai safety') events.keydown({ key, target: {}, ctrlKey: false, metaKey: false, altKey: false });
  assert.equal(root.dataset.safety, 'active');
  assert.equal(button.textContent, 'Reset AI safety mode');
  assert.equal(button.attrs['aria-pressed'], 'true');
  events.keydown({ key: 'Escape', target: {}, ctrlKey: false, metaKey: false, altKey: false });
  assert.equal(root.dataset.safety, undefined);
  assert.equal(button.attrs['aria-pressed'], 'false');
  events.click();
  assert.equal(root.dataset.safety, 'active');
});

test('navigation highlights visible sections and clears after leaving', () => {
  const section = { id: 'research' };
  const attributes = {};
  const link = {
    hash: '#research',
    getAttribute: () => '#research',
    setAttribute: (key, value) => { attributes[key] = value; },
    removeAttribute: key => { delete attributes[key]; },
  };
  let update;
  const IntersectionObserver = class {
    constructor(callback) { update = callback; }
    observe() {}
  };
  runInNewContext(siteScript, {
    window: { location: { hash: '' }, addEventListener() {}, IntersectionObserver },
    document: {
      getElementById: () => null,
      querySelector: selector => selector === '#research' ? section : null,
      querySelectorAll: () => [link],
    },
    IntersectionObserver,
    decodeURIComponent,
  });
  update([{ target: section, isIntersecting: true }]);
  assert.equal(attributes['aria-current'], 'location');
  update([{ target: section, isIntersecting: false }]);
  assert.equal(attributes['aria-current'], undefined);
});

function themeSetup({ prefersLight = false, saved = null, storageThrows = false } = {}) {
  const events = {};
  const root = { dataset: {}, style: {} };
  const button = {
    attrs: {},
    setAttribute(key, value) { this.attrs[key] = value; },
    addEventListener(name, fn) { events[name] = fn; },
  };
  const meta = { setAttribute(key, value) { this[key] = value; } };
  const media = {
    matches: prefersLight,
    addEventListener(name, fn) { events.media = fn; },
  };
  const store = new Map(saved ? [['saahir-theme', saved]] : []);
  const localStorage = {
    getItem(key) { if (storageThrows) throw new Error('blocked'); return store.get(key) || null; },
    setItem(key, value) { if (storageThrows) throw new Error('blocked'); store.set(key, value); },
  };
  const document = {
    documentElement: root,
    addEventListener(name, fn) { events.dom = fn; },
    querySelector(selector) {
      if (selector === '.theme-toggle') return button;
      if (selector === 'meta[name="theme-color"]') return meta;
      return null;
    },
  };
  runInNewContext(themeScript, {
    window: { matchMedia: () => media, localStorage },
    document,
  });
  events.dom();
  return { root, button, meta, events, store, media };
}

test('theme follows the system, toggles, and persists', () => {
  const app = themeSetup({ prefersLight: true });
  assert.equal(app.root.dataset.theme, 'light');
  assert.equal(app.button.textContent, 'Dark');
  assert.equal(app.button.attrs['aria-label'], 'Switch to dark theme');
  app.events.click();
  assert.equal(app.root.dataset.theme, 'dark');
  assert.equal(app.store.get('saahir-theme'), 'dark');
  assert.equal(app.meta.content, '#080b12');
});

test('saved theme wins and unavailable storage does not break the page', () => {
  assert.equal(themeSetup({ prefersLight: true, saved: 'dark' }).root.dataset.theme, 'dark');
  const app = themeSetup({ storageThrows: true });
  assert.doesNotThrow(() => app.events.click());
  assert.equal(app.root.dataset.theme, 'light');
});
