// Checks data/headlines.json before you play: run `npm run validate`.
import { readFileSync } from 'node:fs';
import { tokenize, normalizeWord } from '../src/game.js';

const file = new URL('../data/headlines.json', import.meta.url);
const list = JSON.parse(readFileSync(file, 'utf8'));
const errors = [];
const warnings = [];
const ids = new Set();

list.forEach((h, n) => {
  const where = `#${n + 1} (id ${h.id})`;
  for (const field of ['id', 'headline', 'verb', 'topic', 'source']) {
    if (h[field] === undefined || h[field] === '') errors.push(`${where}: missing "${field}"`);
  }
  if (ids.has(h.id)) errors.push(`${where}: duplicate id`);
  ids.add(h.id);
  if (!h.headline || !h.verb) return;

  const verb = normalizeWord(h.verb);
  const matches = tokenize(h.headline).filter((t) => t.clean === verb);
  if (matches.length === 0) errors.push(`${where}: verb "${h.verb}" is not a word of the headline`);
  if (matches.length > 1) warnings.push(`${where}: verb "${h.verb}" appears twice; the first one is used`);
  if (verb.length < 3) warnings.push(`${where}: verb "${h.verb}" is very short`);
  if (verb.length > 10) warnings.push(`${where}: verb "${h.verb}" is long (${verb.length} sounds to listen to)`);
  if (!['war', 'ai'].includes(h.topic)) warnings.push(`${where}: topic should be "war" or "ai"`);
  if (h.source === 'PLACEHOLDER') warnings.push(`${where}: placeholder headline`);
});

warnings.forEach((w) => console.warn('warning:', w));
errors.forEach((e) => console.error('ERROR:', e));
console.log(`\n${list.length} headlines, ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
