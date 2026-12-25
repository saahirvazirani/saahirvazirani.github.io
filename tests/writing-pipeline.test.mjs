import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { allPosts, build, localPosts, postCard, render } from '../scripts/build.mjs';
import { publications, merge, parseFeed, readSnapshot, root, sync } from '../scripts/substack.mjs';

const old = { title: 'Old', link: 'https://saahirvazirani.substack.com/p/old', date: '2020-01-01T00:00:00.000Z', excerpt: 'old' };

test('sync merges feed updates without losing old entries and strips unsafe HTML', () => {
  const feed = `<rss><channel><item><title>New &amp; news</title><link>https://saahirvazirani.substack.com/p/new?utm=one</link><pubDate>Mon, 01 Jan 2024 00:00:00 GMT</pubDate><description><![CDATA[<p>Hello <b>world</b><script>bad()</script></p>]]></description></item></channel></rss>`;
  const merged = merge([old], parseFeed(feed));
  assert.equal(merged.length, 2);
  assert.equal(merged[0].excerpt, 'Hello world');
  assert.equal(merged[0].link, 'https://saahirvazirani.substack.com/p/new');
});

test('rejects malformed, empty, unsafe, and foreign feeds', () => {
  for (const xml of ['<rss>', '<rss><channel/></rss>', '<!DOCTYPE rss [<!ENTITY x "foo">]><rss/>', '<rss><channel><item><title>x</title><link>javascript:alert(1)</link><pubDate>2024-01-01</pubDate></item></channel></rss>']) {
    assert.throws(() => parseFeed(xml));
  }
});

test('failed fetch retains a usable snapshot and missing snapshot fails', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'writing-test-'));
  try {
    const path = join(dir, 'snapshot.json');
    await writeFile(path, JSON.stringify([old]));
    await sync({ path, fetchFeed: async () => { throw new Error('offline'); } });
  assert.deepEqual(await readSnapshot(path), merge([old]));
    await assert.rejects(sync({ path: join(dir, 'missing.json'), fetchFeed: async () => { throw new Error('offline'); } }));
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('full bodies keep safe formatting and images; excerpt-only updates cannot erase them', () => {
  const full = parseFeed(`<rss xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><item><title>A &amp; B</title><link>https://saahirvazirani.substack.com/p/old</link><pubDate>Mon, 01 Jan 2024 00:00:00 GMT</pubDate><content:encoded><![CDATA[<p>First <strong>bold</strong></p><p>Second paragraph</p><img src="https://example.com/photo.jpg" onerror="bad()"><img src="javascript:bad()"><script>bad()</script>]]></content:encoded></item></channel></rss>`)[0];
  assert.equal(full.title, 'A & B');
  assert.equal(full.excerpt, 'First bold Second paragraph');
  assert.equal(full.contentType, 'full');
  assert.match(full.body, /<strong>bold<\/strong>/);
  assert.match(full.body, /Second paragraph/);
  assert.match(full.body, /src="https:\/\/example.com\/photo.jpg"/);
  assert.doesNotMatch(full.body, /onerror|javascript:|<script>/);
  const short = parseFeed(`<rss><channel><item><title>A &amp; B</title><link>https://saahirvazirani.substack.com/p/old</link><pubDate>Mon, 01 Jan 2024 00:00:00 GMT</pubDate><description>Only an excerpt</description></item></channel></rss>`)[0];
  assert.equal(short.contentType, 'excerpt');
  assert.equal(merge([full], [short])[0].body, full.body);
  assert.equal(merge([full], [short])[0].contentType, 'full');
});

test('output is escaped and script links are removed', () => {
  const html = postCard({ title: '<img onerror=x>', slug: 'test', body: ['<script>bad</script>'] }, { full: true });
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
  assert.throws(() => postCard({ title: 'x', slug: 'x', body: [], links: [{ url: 'javascript:alert(1)' }] }, { full: true }));
  assert.throws(() => postCard({ title: 'x', slug: 'x', body: [], links: [{ url: 'http://example.com' }] }, { full: true }));
  assert.throws(() => render('<div id="x"></div><div id="x"></div>', { x: '' }));
});

test('build renders source templates and nested post pages without browser feed', async () => {
  await build();
  const local = await localPosts();
  const post = local[0];
  const essay = local.find(entry => entry.originalUrl?.endsWith('/how-getting-rejected-from-nearly'));
  const home = await readFile(join(root, 'dist/index.html'), 'utf8');
  const index = await readFile(join(root, 'dist/blogs.html'), 'utf8');
  const sectionPages = await Promise.all(['research.html', 'work.html', 'about.html'].map(file => readFile(join(root, 'dist', file), 'utf8')));
  const article = await readFile(join(root, 'dist/blog', post.slug, 'index.html'), 'utf8');
  for (const page of [home, index, article, ...sectionPages]) {
    assert.doesNotMatch(page, /loadSubstackPosts|blogs\/substack\.js|blogs\/posts\.js/);
    assert.match(page, /http-equiv="Content-Security-Policy"/);
    assert.match(page, /name="referrer" content="strict-origin-when-cross-origin"/);
    assert.doesNotMatch(page, /<script(?![^>]*\bsrc=)[^>]*>/i);
    assert.doesNotMatch(page, /<style\b/i);
    assert.doesNotMatch(page, /href="http:\/\//i);
    assert.match(page, /theme\.js\?v=courier-v5/);
    assert.match(page, /class="theme-toggle"/);
    for (const tag of page.matchAll(/<a\b[^>]*target="_blank"[^>]*>/gi)) {
      assert.match(tag[0], /rel="[^"]*noopener[^"]*noreferrer[^"]*"/i);
    }
  }
  for (const page of [home, index]) {
    assert.doesNotMatch(page, /Coming soon/);
    for (const { host, name } of publications) assert.ok(page.includes(`href="https://${host}/">${name}</a>`));
    assert.ok(page.split(essay.title).length <= 2, 'cross-posts appear at most once');
    if (page.includes(essay.title)) assert.ok(page.includes(essay.originalUrl));
  }
  for (const id of ['research', 'work', 'about', 'writing', 'triage', 'spar-project', 'a4015', 'defensive-agent']) {
    assert.match(home, new RegExp(`id="${id}"`));
  }
  assert.match(home, /zenith/i);
  assert.match(home, /agent\.js\?v=courier-v7/);
  assert.match(home, /src="campus\.js\?v=[^"]+" defer/);
  assert.deepEqual(await readFile(join(root, 'dist/campus.js')), await readFile(join(root, 'campus.js')));
  assert.match(home, /helper-secret-hint/);
  assert.match(home, /type ULTRON/i);
  assert.match(home, /embodied AI/);
  assert.ok((await readFile(join(root, 'dist/assets/fonts/bricolage-grotesque.ttf'))).length > 0);
  if (post.originalUrl) assert.ok(article.includes(post.originalUrl));
  assert.ok(index.includes(essay.title));
  const recent = allPosts(local, await readSnapshot()).filter(entry => !entry.unlisted).slice(0, 3);
  for (const entry of recent) assert.ok(home.includes(`blog/${entry.slug}/`));
  assert.ok(index.includes(`blog/${post.slug}/`));
  assert.ok(article.includes('href="/styles.css?'));
  assert.ok(article.includes('href="#page-title"'));
  assert.ok(article.includes(post.body[0]));
  assert.match(article, /rel="canonical"/);
  assert.match(article, /property="og:title"/);
  assert.match(article, /github\.com\/saahirvazirani/);
  assert.match(sectionPages[0], /Autonomy in Conflict/);
  assert.match(sectionPages[1], /Triage · Member of Technical Staff/);
  assert.match(sectionPages[1], /Cardboard · Student Ambassador/);
  assert.match(sectionPages[2], /Princeton University/);
  assert.equal((home.match(/aria-current="page"/g) || []).length, 0, 'one-page home');
  for (const [name, page] of [['writing', index], ['research', sectionPages[0]], ['work', sectionPages[1]], ['about', sectionPages[2]]]) {
    assert.equal((page.match(/aria-current="page"/g) || []).length, 1, name);
  }
  const substack = (await readSnapshot()).find(entry => entry.link.endsWith('/coming-soon'));
  const substackPage = await readFile(join(root, 'dist/blog/substack-coming-soon/index.html'), 'utf8');
  assert.ok(substackPage.includes(substack.body));
  assert.ok(!substackPage.includes(substack.link));
  assert.ok(substackPage.includes('href="https://saahirvazirani.substack.com/"'));
  for (const page of [home, sectionPages[0]]) {
    assert.ok(!page.includes('nuclear-enrichment-1z7e'));
    assert.ok(page.includes('href="https://apartresearch.com/sprints/cbrn-ai-risks-sprint-2025-09-12-to-2025-09-14"'));
    assert.ok(page.includes('href="https://www.linkedin.com/in/saahir-vazirani-5850a9297/details/projects/"'));
  }
  if (substack.contentType === 'excerpt') assert.match(substackPage, /Excerpt from Substack/);
  assert.ok((await readFile(join(root, 'dist/assets/fonts/manrope.ttf'))).length > 0);
  assert.match(await readFile(join(root, 'dist/theme.js'), 'utf8'), /saahir-theme/);
});

test('both feeds refresh independently and identical slugs keep distinct permalinks', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'publications-'));
  const path = join(dir, 'snapshot.json');
  try {
    await writeFile(path, JSON.stringify([old]));
    const calls = [];
    const posts = await sync({ path, fetchFeed: async url => {
      calls.push(url);
      if (url.includes('saahirvazirani')) return { ok: false, status: 403 };
      return { ok: true, text: async () => `<rss><channel><item><title>New AI post</title><link>https://abundantintelligencesowhat.substack.com/p/old</link><pubDate>2026-01-01</pubDate><description>First issue</description></item></channel></rss>` };
    } });
    assert.deepEqual(calls, publications.map(pub => 'https://' + pub.host + '/feed'));
    assert.deepEqual(posts, await readSnapshot(path));
    assert.deepEqual(allPosts([], posts).map(post => post.slug), ['abundant-intelligence-old', 'substack-old']);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('accept only the expected publication, including a new empty channel', () => {
  const xml = '<rss><channel><title>AI</title><link>https://abundantintelligencesowhat.substack.com</link></channel></rss>';
  assert.deepEqual(parseFeed(xml, publications[1]), []);
  assert.throws(() => parseFeed(xml, publications[0]));
  assert.throws(() => parseFeed(`<rss><channel><item><title>Wrong source</title><link>${old.link}</link><pubDate>2026-01-01</pubDate></item></channel></rss>`, publications[1]));
});

test('selected work opens the same family-monitoring project on both research views', async () => {
  const home = await readFile(join(root, 'index.html'), 'utf8');
  const research = await readFile(join(root, 'research.html'), 'utf8');
  assert.match(home, /href="#does-it-run-in-the-family"/);
  const project = page => page.match(/<details id="does-it-run-in-the-family">([\s\S]*?)<\/details>/)[1].replace(/\s+/g, ' ');
  assert.equal(project(home), project(research));
  for (const url of [
    'https://github.com/Windshield-Viper/apartswarm',
    'https://docs.google.com/document/d/18ycncRjeO5qPKSrOFNEF6ZSSjGI4-hCheUqFJSYoSBM/edit?tab=t.0',
    'https://sid-gupta.com/projects/does-it-run-in-the-family/',
    'https://apartresearch.com/sprints/swarm-alignment-2026',
  ]) assert.ok(project(home).includes('href="' + url + '"'));
});
