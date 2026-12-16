// Checks public/headlines.json: run `npm run validate`.
import { readFileSync } from 'node:fs';
import { normalizeWord } from '../src/game.js';

const list = JSON.parse(readFileSync(new URL('../public/headlines.json', import.meta.url), 'utf8'));
const errors = [];
const warnings = [];
const ids = new Set();

list.forEach((h, n) => {
  const where = `#${n + 1} "${h.headline}"`;
  for (const field of ['id', 'headline', 'topic', 'source', 'date', 'tokens', 'verbs']) {
    if (h[field] === undefined || h[field] === '') errors.push(`${where}: missing "${field}"`);
  }
  if (ids.has(h.id)) errors.push(`${where}: duplicate id`);
  ids.add(h.id);
  if (!Array.isArray(h.verbs) || !Array.isArray(h.tokens)) return;
  if (h.verbs.length < 1 || h.verbs.length > 2) errors.push(`${where}: needs 1 or 2 verbs`);
  h.verbs.forEach((v) => {
    if (h.tokens[v.index]?.role !== 'verb') errors.push(`${where}: verb index ${v.index} is not a verb token`);
    const w = normalizeWord(v.infinitive);
    if (w.length < 2) errors.push(`${where}: verb "${v.infinitive}" is too short`);
    if (w.length > 11) warnings.push(`${where}: verb "${v.infinitive}" is long (${w.length} sounds)`);
  });
  if (!h.tokens.some((t) => t.role === 'noun')) warnings.push(`${where}: no nouns survive the explosion`);
  if (Date.now() - Date.parse(h.date) > 10 * 86400e3) warnings.push(`${where}: older than 10 days`);
});

warnings.forEach((w) => console.warn('warning:', w));
errors.forEach((e) => console.error('ERROR:', e));
console.log(`\n${list.length} headlines, ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
