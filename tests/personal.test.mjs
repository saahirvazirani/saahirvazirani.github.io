import { readFile } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import { parse } from 'parse5';
import { render } from '../scripts/build.mjs';
import { personalSections } from '../scripts/personal-sections.mjs';

test('personal sections preserve known travel and media while keeping uncertainty visible', async () => {
  const countries = JSON.parse(await readFile(new URL('../content/travel.json', import.meta.url)));
  assert.equal(countries.length, 16);
  assert.equal(new Set(countries.map(country => country.code)).size, 16);
  assert.ok(!countries.some(country => /Antigua/i.test(country.name)));
  const media = JSON.parse(await readFile(new URL('../content/media.json', import.meta.url)));
  assert.equal(media.filter(item => item.title === 'Hatchet').length, 1);
  assert.equal(media.filter(item => item.title === 'The Psychology of Money').length, 1);
  assert.equal(media.filter(item => item.status === 'Reading').length, 2);
  assert.equal(media.find(item => item.id === 'media-35').url, 'https://www.8020ai.co/subscribe');
  assert.equal(media.find(item => item.id === 'media-01').creator, 'Stephen R. Covey');
  assert.ok(media.every(item => item.creator));
  assert.ok(media.every(item => !/confirm|volumes to add/.test(item.note)));
  assert.equal(media.length, 48);
  const sections = await personalSections();
  assert.ok(sections['media-content'].includes('Empire of AI'));
  assert.ok(sections['media-content'].includes('https://alignment.dais.princeton.edu/aias-podcast'));
  for (const item of media) {
    assert.ok(sections['media-content'].includes('id="' + item.id + '"'));
    if (item.url) assert.ok(sections['media-content'].includes('href="' + item.url + '"'));
  }
  assert.ok(sections['travel-content'].includes('16 countries'));
});

test('production media item links and new section anchors all have one target', async () => {
  const html = render(await readFile(new URL('../index.html', import.meta.url), 'utf8'), { ...await personalSections(), 'latest-writing': '', 'latest-substack': '' });
  const ids = new Set(), hrefs = [];
  function walk(node) {
    for (const attribute of node.attrs || []) {
      if (attribute.name === 'id') {
        assert.ok(!ids.has(attribute.value), 'duplicate id ' + attribute.value);
        ids.add(attribute.value);
      }
      if (attribute.name === 'href' && attribute.value.startsWith('#')) hrefs.push(attribute.value.slice(1));
    }
    for (const child of node.childNodes || []) walk(child);
  }
  walk(parse(html));
  for (const id of hrefs) assert.ok(ids.has(id), 'missing target ' + id);
  assert.ok(ids.has('travel') && ids.has('media') && ids.has('media-46'));
});
