import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { curlFeed } from '../scripts/rss-client.mjs';
import { sync, publications, readSnapshot } from '../scripts/substack.mjs';

const old = { title: 'Existing', link: 'https://saahirvazirani.substack.com/p/existing', date: '2026-01-01', excerpt: 'Keep me' };
const feed = (host, hasPost = true) => `<rss><channel><title>Publication</title><link>https://${host}</link>${hasPost ? `<item><title>New</title><link>https://${host}/p/new</link><pubDate>2027-01-01</pubDate><description>Hello</description></item>` : ''}</channel></rss>`;
const response = text => ({ ok: true, status: 200, text: async () => text });

test('curl client uses HTTPS, bounded requests and separates the HTTP status from RSS', async () => {
  const url = 'https://' + publications[0].host + '/feed';
  const rss = feed(publications[0].host);
  const result = await curlFeed(url, { headers: { Accept: 'application/rss+xml' } }, async (command, args, options) => {
    assert.equal(command, 'curl');
    assert.equal(args.at(-1), url);
    assert.ok(args.includes('=https') && args.includes('--max-filesize'));
    assert.ok(options.timeout <= 65000);
    assert.ok(!options.shell);
    return { stdout: rss + '\n200' };
  });
  assert.equal(result.status, 200);
  assert.equal(await result.text(), rss);
  const forbidden = await curlFeed(url, {}, async () => ({ stdout: '<html>Forbidden</html>\n403' }));
  assert.equal(forbidden.ok, false);
  await assert.rejects(curlFeed('https://unrelated.example/feed'));
  await assert.rejects(curlFeed(url, {}, async () => ({ stdout: 'unexpected output' })));
});

async function withSnapshot(run) {
  const directory = await mkdtemp(join(tmpdir(), 'rss-client-'));
  const path = join(directory, 'posts.json');
  const statusPath = join(directory, 'status.json');
  await writeFile(path, JSON.stringify([old]));
  try { await run({ path, statusPath }); }
  finally { await rm(directory, { recursive: true, force: true }); }
}

test('a 403 falls back to a second client and an empty publication counts as successful', () => withSnapshot(async options => {
  const calls = [];
  const posts = await sync({
    ...options, strict: true,
    fetchFeed: async () => ({ ok: false, status: 403 }),
    fallbackFeed: async url => {
      calls.push(url);
      const host = new URL(url).hostname;
      return response(feed(host, host === publications[0].host));
    },
  });
  assert.equal(calls.length, 2);
  assert.equal(posts.length, 2);
  assert.ok(posts.some(post => post.title === 'Existing'));
  const status = JSON.parse(await readFile(options.statusPath, 'utf8'));
  assert.equal(status.ok, true);
  assert.deepEqual(status.publications.map(pub => [pub.ok, pub.postCount, pub.transport]), [[true, 1, 'node-fetch'], [true, 0, 'node-fetch']]);
}));

test('invalid XML triggers fallback before anything can be saved', () => withSnapshot(async options => {
  await sync({
    ...options, strict: true,
    fetchFeed: async () => response('<html>Not a feed</html>'),
    fallbackFeed: async url => response(feed(new URL(url).hostname, false)),
  });
  assert.equal((await readSnapshot(options.path)).length, 1);
  assert.equal(JSON.parse(await readFile(options.statusPath, 'utf8')).ok, true);
}));

test('strict sync reports failure while keeping saved posts intact', () => withSnapshot(async options => {
  await assert.rejects(sync({
    ...options, strict: true,
    fetchFeed: async () => ({ ok: false, status: 403 }),
    fallbackFeed: async () => { throw new Error('timeout'); },
  }), /refresh incomplete/);
  assert.equal((await readSnapshot(options.path)).length, 1);
  const status = JSON.parse(await readFile(options.statusPath, 'utf8'));
  assert.equal(status.ok, false);
  assert.ok(status.publications.every(pub => !pub.ok && /403/.test(pub.error)));
}));

test('one feed failure cannot be hidden by the other feed succeeding', () => withSnapshot(async options => {
  await assert.rejects(sync({
    ...options, strict: true,
    fetchFeed: async url => new URL(url).hostname === publications[0].host
      ? response(feed(publications[0].host))
      : { ok: false, status: 403 },
  }));
  const status = JSON.parse(await readFile(options.statusPath, 'utf8'));
  assert.deepEqual(status.publications.map(pub => pub.ok), [true, false]);
  assert.equal((await readSnapshot(options.path)).length, 2);
}));
