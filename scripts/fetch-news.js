// Collects war / AI headlines from the feeds in feeds.js and writes public/headlines.json.
//   npm run fetch-news                      -> live feeds
//   node scripts/fetch-news.js --offline f  -> read feed XML from file f instead (for testing)
// Old headlines (> MAX_AGE_DAYS) drop out; new ones are added; at most MAX_HEADLINES are kept.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { FEEDS, TOPICS, MAX_HEADLINES, MAX_AGE_DAYS } from './feeds.js';
import { cleanHeadline, tagHeadline } from './lib/tag-headline.js';

const OUT = new URL('../public/headlines.json', import.meta.url);

// ---- feed parsing (RSS 2.0 and Atom, no dependency) ----

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function decode(s = '') {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&(\w+);/g, (m, n) => ENTITIES[n] ?? m)
    .trim();
}
const tag = (block, name) => block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))?.[1];

export function parseFeed(xml) {
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  return blocks.map((b) => ({
    title: decode(tag(b, 'title')),
    url: decode(tag(b, 'link')) || b.match(/<link[^>]*href="([^"]+)"/i)?.[1] || '',
    source: decode(tag(b, 'source')),
    date: decode(tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date')),
  })).filter((i) => i.title);
}

async function download(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'DOOM-parole-in-liberta student project (RSS reader)' },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

// ---- main ----

const topicOf = (h) => (TOPICS.war.test(h) ? 'war' : TOPICS.ai.test(h) ? 'ai' : null);
const key = (h) => h.toLowerCase().replace(/[^a-z0-9]/g, '');

async function main() {
  const offline = process.argv.indexOf('--offline');
  const sources = offline > -1
    ? [{ name: 'offline', xml: readFileSync(process.argv[offline + 1], 'utf8') }]
    : FEEDS;

  const items = [];
  for (const feed of sources) {
    try {
      const xml = feed.xml ?? await download(feed.url);
      const found = parseFeed(xml);
      found.forEach((i) => items.push({ ...i, source: i.source || feed.name }));
      console.log(`  ok   ${feed.name.padEnd(20)} ${found.length} items  ${feed.url ?? ''}`);
    } catch (e) {
      console.log(`  FAIL ${feed.name.padEnd(20)} ${e.message}  ${feed.url}`);
    }
  }

  const cutoff = Date.now() - MAX_AGE_DAYS * 86400e3;
  const skipped = {};
  const skip = (why) => { skipped[why] = (skipped[why] || 0) + 1; };
  const fresh = [];

  for (const item of items) {
    const time = Date.parse(item.date);
    if (Number.isFinite(time) && time < cutoff) { skip('too old'); continue; }
    const headline = cleanHeadline(item.title);
    if (!headline) { skip('question / opinion / length'); continue; }
    const topic = topicOf(headline);
    if (!topic) { skip('not war or AI'); continue; }
    const tagged = tagHeadline(headline);
    if (tagged.reason) { skip(tagged.reason.startsWith('ambiguous') ? 'grammar unclear' : tagged.reason); continue; }
    fresh.push({
      id: createHash('sha1').update(key(headline)).digest('hex').slice(0, 10),
      headline,
      topic,
      source: item.source,
      url: item.url,
      date: Number.isFinite(time) ? new Date(time).toISOString() : new Date().toISOString(),
      tokens: tagged.tokens,
      verbs: tagged.verbs,
    });
  }

  // Merge with what we already have (placeholders are dropped as soon as real ones exist).
  const previous = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : [];
  const byKey = new Map();
  for (const h of [...fresh, ...previous]) {
    if (h.source === 'PLACEHOLDER' && fresh.length) continue;
    if (Date.parse(h.date) < cutoff) continue;
    if (!byKey.has(key(h.headline))) byKey.set(key(h.headline), h);
  }
  const all = [...byKey.values()]
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, MAX_HEADLINES);

  if (all.length === 0) {
    console.log('\nNo usable headlines: keeping the old file.');
    process.exit(1);
  }
  writeFileSync(OUT, `${JSON.stringify(all, null, 1)}\n`);
  console.log(`\n${items.length} items read, ${fresh.length} new usable, ${all.length} in public/headlines.json`);
  console.log('skipped:', skipped);
}

// Run only when called as a script (the tests import parseFeed without fetching anything).
if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
