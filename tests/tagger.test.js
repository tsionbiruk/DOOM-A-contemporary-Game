// Checks the grammar step on real headlines (Al Jazeera / NPR, Dec 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tagHeadline, cleanHeadline } from '../scripts/lib/tag-headline.js';
import { parseFeed } from '../scripts/fetch-news.js';

const verbsOf = (h) => tagHeadline(h).verbs?.map((v) => v.infinitive);

test('headline-style verbs are found and put in the infinitive', () => {
  assert.deepEqual(verbsOf('Russia hits Ukraine with deadly attacks as biggest prisoner swap under way'), ['hit']);
  assert.deepEqual(verbsOf('UK accuses Russia of cyberattack on energy'), ['accuse']);
  assert.deepEqual(verbsOf('Australia investigates wave of cyberattacks as Albanese urges AI safeguards'), ['investigate', 'urge']);
});

test('adjectives, adverbs and punctuation go; nouns stay; connectors become signs', () => {
  const { tokens } = tagHeadline('Russia hits Ukraine with deadly attacks as biggest prisoner swap under way');
  const roles = Object.fromEntries(tokens.map((t) => [t.text, t.symbol || t.role]));
  assert.equal(roles.Russia, 'noun');
  assert.equal(roles.deadly, 'drop');
  assert.equal(roles.with, '+');
  assert.equal(roles.as, '=');
});

test('more than two verbs: the most important are kept', () => {
  const v = verbsOf('Gunmen kill five and wound ten as police say they fled');
  assert.ok(v.includes('kill'));
  assert.equal(v.length, 2);
});

test('doubtful grammar is skipped instead of guessed', () => {
  assert.ok(tagHeadline('Putin tells the G20 in a video address that Russia is open to peace').reason);
});

test('questions and opinion pieces are skipped; subtitles cut', () => {
  assert.equal(cleanHeadline('Should AI be shaped by faith?'), null);
  assert.equal(cleanHeadline('UK accuses Russia of cyberattack on energy: Are they on the rise?'), 'UK accuses Russia of cyberattack on energy');
});

test('RSS and Atom are both read', () => {
  const rss = '<rss><channel><item><title><![CDATA[Drones hit &amp; run]]></title><link>https://x/1</link><pubDate>Wed, 16 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>';
  const atom = '<feed><entry><title>Robots replace staff</title><link href="https://x/2"/><updated>2026-12-16T10:00:00Z</updated></entry></feed>';
  assert.deepEqual(parseFeed(rss)[0].title, 'Drones hit & run');
  assert.deepEqual(parseFeed(atom)[0].url, 'https://x/2');
});
