import { readFile, mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import sanitizeHtml from 'sanitize-html';
import { parseFragment } from 'parse5';
import { curlFeed } from './rss-client.mjs';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const snapshotPath = join(root, 'blogs/substack-snapshot.json');
export const syncStatusPath = join(root, 'blogs/substack-sync-status.json');
export const publications = [
  { host: 'saahirvazirani.substack.com', name: 'Salvages by Saahir', prefix: 'substack-' },
  { host: 'abundantintelligencesowhat.substack.com', name: 'Abundant Intelligence, So What?', prefix: 'abundant-intelligence-' },
];

export function publicationFor(link) {
  const { hostname } = new URL(link);
  return publications.find(pub => pub.host === hostname);
}

function text(value) {
  if (typeof value !== 'string') throw new Error('Expected text');
  const fragment = parseFragment(sanitizeBody(value));
  const blocks = new Set(['p', 'br', 'h2', 'h3', 'h4', 'blockquote', 'ul', 'ol', 'li', 'figure', 'figcaption', 'hr', 'pre']);
  function extract(node) {
    if (node.nodeName === '#text') return node.value;
    const content = (node.childNodes || []).map(extract).join('');
    return blocks.has(node.tagName) ? ` ${content} ` : content;
  }
  return extract(fragment).replace(/\s+/g, ' ').trim();
}

function sanitizeBody(value) {
  if (typeof value !== 'string') throw new Error('Invalid post body');
  return sanitizeHtml(value, {
    allowedTags: ['p', 'br', 'h2', 'h3', 'h4', 'blockquote', 'ul', 'ol', 'li', 'strong', 'em', 'b', 'i', 'a', 'img', 'figure', 'figcaption', 'hr', 'pre', 'code'],
    allowedAttributes: { a: ['href', 'title'], img: ['src', 'alt', 'width', 'height'] },
    allowedSchemes: ['https', 'mailto'],
    allowedSchemesByTag: { img: ['https'] },
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    exclusiveFilter: frame => frame.tag === 'a' && /^https:\/\/(?:saahirvazirani|abundantintelligencesowhat)\.substack\.com\/subscribe(?:[/?#]|$)/i.test(frame.attribs.href || '')
  });
}

export function normalize(post) {
  if (!post || typeof post !== 'object') throw new Error('Invalid post');
  const title = text(post.title);
  const url = new URL(post.link);
  if (!title || url.protocol !== 'https:' || !publicationFor(url) || url.port || url.username || url.password || !/^\/p\/[^/]+\/?$/.test(url.pathname)) throw new Error('Invalid Substack post URL or title');
  url.search = '';
  url.hash = '';
  url.pathname = url.pathname.replace(/\/$/, '');
  const date = new Date(post.date);
  if (!post.date || Number.isNaN(date.getTime())) throw new Error('Invalid post date');
  const contentType = post.contentType === 'full' ? 'full' : 'excerpt';
  const body = sanitizeBody(post.body ?? post.excerpt ?? '');
  let excerpt = text(post.excerpt || body);
  if (excerpt.length > 220) excerpt = excerpt.slice(0, 217).trimEnd() + '...';
  return { title, link: url.href, date: date.toISOString(), excerpt, body, contentType };
}

export function merge(...groups) {
  const byLink = new Map();
  for (const group of groups) {
    if (!Array.isArray(group)) throw new Error('Invalid snapshot');
    for (const post of group) {
      const entry = normalize(post);
      const previous = byLink.get(entry.link);
      if (previous?.contentType === 'full' && entry.contentType !== 'full') {
        entry.body = previous.body;
        entry.contentType = 'full';
      }
      byLink.set(entry.link, entry);
    }
  }
  return [...byLink.values()].sort((a, b) => b.date.localeCompare(a.date) || a.link.localeCompare(b.link));
}

export async function readSnapshot(path = snapshotPath) {
  const posts = merge(JSON.parse(await readFile(path, 'utf8')));
  if (!posts.length) throw new Error('Snapshot contains no posts');
  return posts;
}

export function parseFeed(xml, publication) {
  if (Buffer.byteLength(xml) > 5_000_000 || /<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml) || XMLValidator.validate(xml) !== true) throw new Error('Invalid or unsafe feed XML');
  const data = new XMLParser({ ignoreAttributes: false, parseTagValue: false }).parse(xml);
  const channel = data?.rss?.channel;
  const items = channel?.item;
  // A new publication can have a valid RSS channel before its first issue.
  if (!items && publication && channel?.title && channel.link?.replace(/\/$/, '') === `https://${publication.host}`) return [];
  if (!items) throw new Error('Feed contains no posts');
  const posts = (Array.isArray(items) ? items : [items]).map(item => {
    if (publication && new URL(item.link).hostname !== publication.host) throw new Error('Unexpected publication');
    const full = typeof item['content:encoded'] === 'string' && item['content:encoded'].trim();
    const body = full || item.description || '';
    return normalize({ title: item.title, link: item.link, date: item.pubDate, body, excerpt: body, contentType: full ? 'full' : 'excerpt' });
  });
  if (!posts.length) throw new Error('Feed contains no posts');
  return merge(posts);
}

async function writeJson(posts, path) {
  await mkdir(dirname(path), { recursive: true });
  const temp = `${path}.${process.pid}.tmp`;
  await writeFile(temp, JSON.stringify(posts, null, 2) + '\n');
  await rename(temp, path);
}

export async function writeSnapshot(posts, path = snapshotPath) {
  await writeJson(posts, path);
}

export async function sync({
  path = snapshotPath,
  fetchFeed = curlFeed,
  fallbackFeed = fetchFeed === curlFeed ? fetch : null,
  statusPath = path === snapshotPath ? syncStatusPath : null,
  strict = false,
} = {}) {
  const baseline = await readSnapshot(path);
  const outcomes = await Promise.all(publications.map(async publication => {
    const { host, name } = publication;
    const url = `https://${host}/feed`;
    const attempts = [{ request: fetchFeed, transport: fetchFeed === curlFeed ? 'curl' : 'primary' }];
    if (fallbackFeed) attempts.push({ request: fallbackFeed, transport: 'node-fetch' });
    const errors = [];
    for (const { request, transport } of attempts) {
      try {
        const response = await request(url, {
          signal: AbortSignal.timeout(20000),
          headers: { Accept: 'application/rss+xml, application/xml, text/xml', 'User-Agent': 'SaahirVaziraniRSS/1.0 (+https://saahirvazirani.github.io/)' }
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const posts = parseFeed(await response.text(), publication);
        const status = { host, name, url, ok: true, checkedAt: new Date().toISOString(), postCount: posts.length, transport };
        console.log(`Substack ${host}: ${posts.length} public posts verified via ${transport}`);
        return { posts, status };
      } catch (error) {
        errors.push(`${transport}: ${error.message.replace(/[\r\n]+/g, ' ').slice(0, 150)}`);
      }
    }
    const reason = errors.join('; ');
    const prefix = process.env.GITHUB_ACTIONS && path === snapshotPath ? '::warning title=Substack refresh failed::' : 'Substack refresh failed: ';
    console.warn(`${prefix}${host} retained saved posts. ${reason}`);
    return { posts: [], status: { host, name, url, ok: false, checkedAt: new Date().toISOString(), error: reason } };
  }));
  const posts = merge(baseline, ...outcomes.map(outcome => outcome.posts));
  if (outcomes.some(outcome => outcome.posts.length)) await writeSnapshot(posts, path);
  const healthy = outcomes.every(outcome => outcome.status.ok);
  if (statusPath) {
    await writeJson({
      ok: healthy,
      checkedAt: new Date().toISOString(),
      publications: outcomes.map(outcome => outcome.status),
    }, statusPath);
  }
  if (strict && !healthy) throw new Error('Substack refresh incomplete. Saved posts are intact; refusing to report a successful sync.');
  return posts;
}
