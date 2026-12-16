// Turns a headline into "parole in libertà" following Marinetti's Technical Manifesto (1912):
//   - destroy syntax: nouns are kept but scattered at random (done in the game)
//   - verbs in the infinitive
//   - abolish adjectives, adverbs and punctuation
//   - join each noun to its double (noun pairs, done in the game)
//   - replace connecting words with mathematical signs (+ - x = > <)
// Runs at fetch time (Node), so the game itself needs no grammar library.
//
// Tagging: wink-nlp (statistical) + repair rules for headline grammar + compromise as a second opinion.
// Taggers are trained on normal prose and misread headlines ("Russia hits Ukraine": "hits" as a noun),
// so doubtful headlines are skipped rather than guessed. The feeds give us more than enough.
import winkNLP from 'wink-nlp';
import model from 'wink-eng-lite-web-model';
import compromise from 'compromise';
import { scoreVerb } from './verb-ranks.js';

const wink = winkNLP(model);
const its = wink.its;

// Connecting words that become signs instead of disappearing (manifesto: "+ - x : = > <").
const SYMBOLS = {
  and: '+', with: '+', plus: '+',
  against: 'x', versus: 'x', vs: 'x',
  without: '-', minus: '-',
  is: '=', are: '=', as: '=', like: '=',
  over: '>', than: '>', above: '>', beyond: '>',
  under: '<', below: '<',
};
const MAX_VERBS = 2;
const NOUNISH = new Set(['NOUN', 'PROPN', 'NUM']);
const BE = new Set(['be', 'is', 'are', 'was', 'were', 'been', 'being']);

/** Compromise check: can this word be a finite verb? ("it rises" -> yes). Returns the infinitive or null. */
function asVerb(word) {
  const doc = compromise(`it ${word.toLowerCase()}`);
  if (!doc.has('#Verb')) return null;
  const inf = doc.verbs().toInfinitive().text().replace(/^it\s+/, '').trim();
  return /^[a-z]+$/.test(inf) ? inf : null;
}
const isAdjectiveForCompromise = (word) => compromise(word).has('#Adjective') && !compromise(word).has('#Noun');

/** Keep the part of the headline that is news, not commentary. Returns null to skip it. */
export function cleanHeadline(raw) {
  let h = raw.replace(/\s+/g, ' ').trim();
  if (/\?\s*$/.test(h.split(/:\s/)[0])) return null;                 // a question, not news
  if (/:\s/.test(h)) h = h.split(/:\s/)[0];                           // "UK accuses Russia…: Are they…?" -> first part
  if (/^(opinion|analysis|explainer|live|watch|video|podcast|quiz)\b/i.test(h)) return null;
  h = h.replace(/\s[|–-]\s.*$/, '');                                  // " - Source name" / " | Live updates"
  const words = h.split(' ').length;
  if (words < 4 || words > 16) return null;
  return h;
}

/**
 * Returns { tokens, verbs } or { reason } when the headline should be skipped.
 * tokens: [{ text, pre, post, role: 'noun'|'verb'|'drop', clean?, symbol?, infinitive? }]
 * verbs:  [{ index, infinitive }]  (1 or 2, in headline order)
 */
export function tagHeadline(headline) {
  const doc = wink.readDoc(headline);
  const toks = [];
  doc.tokens().each((t) => {
    toks.push({ text: t.out(), pos: t.out(its.pos), lemma: t.out(its.lemma).toLowerCase(), pre: t.out(its.precedingSpaces) });
  });

  // --- repair rules for headline grammar ---
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    const prev = toks[i - 1];
    const next = toks[i + 1];
    const word = t.text.toLowerCase();
    // "Russia hits Ukraine", "toll rises to 18": a verb in -s read as a plural noun after the subject.
    if (t.pos === 'NOUN' && /[^s]s$/.test(word) && prev && NOUNISH.has(prev.pos)
        && next && ['PROPN', 'NOUN', 'NUM', 'ADP', 'ADJ', 'DET'].includes(next.pos)) {
      const inf = asVerb(word);
      if (inf && !toks.some((o) => o.pos === 'VERB')) { t.pos = 'VERB'; t.lemma = inf; }
      else if (inf) return { reason: `ambiguous "${t.text}"` };
    }
    // "have sanctions failed": a plural read as a verb right before the real verb.
    if (t.pos === 'VERB' && /s$/.test(word) && next && next.pos === 'VERB') t.pos = 'NOUN';
    // "a video address": a word after an article (+ noun) read as a verb. Too risky: skip.
    if (t.pos === 'VERB' && prev && (prev.pos === 'DET' || (NOUNISH.has(prev.pos) && toks[i - 2]?.pos === 'DET'))
        && !/(ed|ing)$/.test(word)) {
      return { reason: `ambiguous "${t.text}"` };
    }
    // "be shaped by": passive participle read as an adjective.
    if (t.pos === 'ADJ' && /ed$/.test(word) && prev && BE.has(prev.text.toLowerCase())) {
      const inf = asVerb(word);
      if (inf) { t.pos = 'VERB'; t.lemma = inf; }
    }
    // "Tribal protesters", "Colombian navy": adjectives capitalised at the start, read as names.
    if (t.pos === 'PROPN' && i === 0 && isAdjectiveForCompromise(t.text)) t.pos = 'ADJ';
  }

  // --- choose the verbs ---
  const candidates = [];
  toks.forEach((t, i) => {
    if (t.pos !== 'VERB') return;
    const inf = t.lemma.replace(/[^a-z]/g, '');
    if (inf.length < 2 || BE.has(inf) || inf === 'have' || inf === 'do') return;
    candidates.push({ index: i, infinitive: inf, score: scoreVerb(inf) });
  });
  if (candidates.length === 0) return { reason: 'no verb' };

  // Two verbs or fewer: use them all. More: the most important ones (kill, die, strike…).
  let chosen = candidates;
  if (candidates.length > MAX_VERBS) {
    chosen = [...candidates].sort((a, b) => b.score - a.score || a.index - b.index).slice(0, MAX_VERBS);
    chosen.sort((a, b) => a.index - b.index);
  }
  const seen = new Set();
  chosen = chosen.filter((v) => !seen.has(v.infinitive) && seen.add(v.infinitive));
  const chosenIdx = new Map(chosen.map((v) => [v.index, v.infinitive]));

  // --- roles ---
  const tokens = [];
  toks.forEach((t, i) => {
    if (t.pos === 'PUNCT' || t.pos === 'PART' && /^['’]s$/.test(t.text)) {
      // abolish punctuation: glue it to the previous token for the first (grammatical) display only
      if (tokens.length) tokens[tokens.length - 1].post += t.text;
      return;
    }
    const base = { text: t.text, pre: tokens.length ? (t.pre ? ' ' : '') : '', post: '' };
    if (chosenIdx.has(i)) { tokens.push({ ...base, role: 'verb', infinitive: chosenIdx.get(i) }); return; }
    if (NOUNISH.has(t.pos)) {
      const clean = t.text.replace(t.pos === 'NUM' ? /[^\p{N}.,-]/gu : /[^\p{L}\p{N}-]/gu, '');
      if (clean) { tokens.push({ ...base, role: 'noun', clean }); return; }
    }
    const symbol = SYMBOLS[t.text.toLowerCase()];
    tokens.push(symbol ? { ...base, role: 'drop', symbol } : { ...base, role: 'drop' });
  });

  const verbs = tokens
    .map((t, index) => (t.role === 'verb' ? { index, infinitive: t.infinitive } : null))
    .filter(Boolean);
  return { tokens, verbs };
}
