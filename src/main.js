// Game flow: which screen comes after which. Rules are in game.js, sounds in audio.js.
import './style.css';
import { CONFIG } from './config.js';
import { createRound, pickHeadline } from './game.js';
import * as audio from './audio.js';
import { requestMotionPermission, createShakeMeter } from './shake.js';
import { buildShardKeyboard } from './keyboard.js';
import {
  $, wait, showScreen, updateKeyboard, renderSlots, highlightSlot, renderFuse, retrigger,
} from './ui.js';

let headlines = [];
const usedIds = new Set();
let round = null;
let roundId = 0;          // guards async phases if a new round starts mid-animation
let soundsReady = null;   // Promise from audio.loadSounds()
let typed = [];           // letters typed into the blanks on the guess screen
let playback = null;      // current playWords() handle

// ---------- headlines (public/headlines.json, refreshed by `npm run fetch-news`) ----------

$('#btn-start').disabled = true;
fetch('headlines.json', { cache: 'no-cache' })
  .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then((list) => {
    headlines = list.filter((h) => h.verbs?.length && h.tokens?.length);
    if (!headlines.length) throw new Error('no headlines');
    $('#btn-start').disabled = false;
  })
  .catch((e) => {
    console.error('[headlines]', e);
    $('#load-error').hidden = false;
  });

// ---------- start ----------

$('#btn-start').addEventListener('click', () => {
  // Order matters on iPhone: motion permission first, still inside the tap.
  requestMotionPermission();
  audio.unlockAudio();
  soundsReady ??= audio.loadSounds();
  startRound();
});

$('#btn-rules').addEventListener('click', () => {
  const rules = $('#rules');
  rules.hidden = !rules.hidden;
});

document.querySelectorAll('[data-action="restart"]').forEach((b) => b.addEventListener('click', startRound));

function startRound() {
  playback?.stop();
  const entry = pickHeadline(headlines, { exclude: usedIds });
  usedIds.add(entry.id);
  round = createRound(entry, CONFIG);
  typed = [];
  roundId += 1;
  runHeadlinePhase(roundId);
}

// ---------- headline → frost → shake → explode ----------

async function runHeadlinePhase(id) {
  const stage = $('#stage');
  stage.className = 'stage is-sentence';
  stage.innerHTML = '';
  const sentence = document.createElement('div');
  sentence.className = 'sentence';
  const els = round.entry.tokens.map((t) => {
    if (t.pre && sentence.childNodes.length) sentence.append(' ');
    const s = document.createElement('span');
    s.className = 'word';
    s.textContent = t.text + t.post;
    sentence.append(s);
    return s;
  });
  stage.append(sentence);
  $('#frost').classList.remove('is-frosted');
  $('#btn-fake-shake').hidden = true;
  showScreen('headline');

  await wait(CONFIG.revealMs);
  if (id !== roundId) return;
  $('#frost').classList.add('is-frosted');

  await shakePhase(els);
  if (id !== roundId) return;
  await explode(els);
  if (id !== roundId) return;
  goListen();
}

function shakePhase(els) {
  return new Promise((resolve) => {
    const prompt = $('#shake-prompt');
    const fakeBtn = $('#btn-fake-shake');
    const meter = createShakeMeter({
      ...CONFIG.shake,
      onEnergy: (e) => jitter(els, prompt, e),
      onFull: () => { fakeBtn.onclick = null; resolve(); },
    });
    meter.start();
    fakeBtn.onclick = () => meter.push(CONFIG.shake.tapEnergy);
    setTimeout(() => { if (!meter.hasMotion()) fakeBtn.hidden = false; }, CONFIG.shake.fallbackAfterMs);
  });
}

const rand = () => Math.random() * 2 - 1;
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function jitter(els, prompt, e) {
  els.forEach((s) => {
    s.style.transform = `translate(${rand() * e * 40}px, ${rand() * e * 40}px) rotate(${rand() * e * 25}deg)`;
  });
  prompt.style.transform = `scale(${1 + e * 0.6}) rotate(${rand() * e * 12}deg)`;
}

/**
 * Marinetti's rules, applied to the words on screen:
 * adjectives/adverbs/articles/punctuation explode; connectors become signs (+ x = > <);
 * nouns survive, joined to their double (TRADE-DEAL), scattered at random in mixed typefaces;
 * verbs turn into the infinitive and gather, unreadable, in the centre.
 */
async function explode(els) {
  audio.playBoom();
  navigator.vibrate?.(250);
  $('#frost').classList.remove('is-frosted');

  const stage = $('#stage');
  const tokens = round.entry.tokens;
  els.forEach((s) => { s.style.transition = 'none'; s.style.transform = ''; });
  const box = stage.getBoundingClientRect();
  const rects = els.map((s) => s.getBoundingClientRect());
  els.forEach((s, i) => {
    s.style.position = 'absolute';
    s.style.left = `${rects[i].left - box.left}px`;
    s.style.top = `${rects[i].top - box.top}px`;
    stage.append(s);
  });
  stage.querySelector('.sentence')?.remove();
  stage.className = 'stage is-free';

  // Noun pairs: runs of nouns are cut into twos and joined with a hyphen.
  const pairText = new Map();
  const absorbed = new Set();
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].role !== 'noun') continue;
    let end = i;
    while (tokens[end + 1]?.role === 'noun') end++;
    for (let p = i; p <= end; p += 2) {
      const second = p + 1 <= end ? tokens[p + 1].clean : null;
      pairText.set(p, second ? `${tokens[p].clean}-${second}` : tokens[p].clean);
      if (second) absorbed.add(p + 1);
    }
    i = end;
  }

  const verbIdx = tokens.map((t, i) => (t.role === 'verb' ? i : -1)).filter((i) => i >= 0);
  const placed = [];
  const W = box.width;
  const H = box.height;

  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  tokens.forEach((t, i) => {
    const s = els[i];
    const r = rects[i];
    const x0 = r.left - box.left;
    const y0 = r.top - box.top;
    s.style.transition = 'transform 1.1s cubic-bezier(.2,.7,.3,1), opacity 1s, filter 1s';

    if (t.role === 'verb') {
      s.textContent = t.infinitive;
      s.classList.add('is-verb-word');
      const row = verbIdx.indexOf(i);
      const tx = W / 2 - s.offsetWidth;
      const ty = H * 0.32 + row * 70;
      s.style.transform = `translate(${tx - x0}px, ${ty - y0}px) scale(2)`;
      s.style.filter = 'blur(8px)'; // the verb arrives unreadable
      return;
    }
    const keeps = (t.role === 'noun' && !absorbed.has(i)) || t.symbol;
    if (!keeps) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.max(W, H) * 1.3;
      s.style.transform = `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) rotate(${rand() * 720}deg) scale(${1 + Math.random() * 2})`;
      s.style.opacity = '0';
      return;
    }

    // a free word: new text, typeface, size, angle, place
    const fw = CONFIG.freeWords;
    s.textContent = t.symbol || pairText.get(i);
    s.classList.add(t.symbol ? 'is-sign' : 'is-noun');
    s.style.fontFamily = pick(fw.fonts);
    const wanted = ((fw.minRem + Math.random() * (fw.maxRem - fw.minRem)) * 16) / parseFloat(getComputedStyle(s).fontSize);
    const k = Math.min(wanted, (W * 0.9) / s.offsetWidth); // long noun pairs must still fit the screen
    const w = s.offsetWidth * k;
    const h = s.offsetHeight * k;
    let best = null;
    for (let tries = 0; tries < 30; tries++) {
      const cand = { x: Math.random() * Math.max(1, W - w), y: H * 0.04 + Math.random() * Math.max(1, H * 0.9 - h), w, h };
      const overlap = placed.reduce((sum, p) => sum
        + Math.max(0, Math.min(cand.x + w, p.x + p.w) - Math.max(cand.x, p.x))
        * Math.max(0, Math.min(cand.y + h, p.y + p.h) - Math.max(cand.y, p.y)), 0);
      if (!best || overlap < best.overlap) best = { ...cand, overlap };
      if (overlap === 0) break;
    }
    placed.push(best);
    const rot = rand() * fw.maxRotateDeg;
    // scale around the top-left corner so the measured box matches
    s.style.transformOrigin = '0 0';
    s.style.transform = `translate(${best.x - x0}px, ${best.y - y0}px) rotate(${rot}deg) scale(${k})`;
  });
  await wait(1400);
}

// ---------- listen to the verb(s) ----------

function goListen() {
  document.querySelectorAll('.is-verb-word').forEach((s) => { s.style.opacity = '0'; });
  showScreen('listen');
  const n = round.answers.length;
  $('#listen-hint').textContent = n === 1 ? 'one verb, in the infinitive' : `${n} verbs, in the infinitive`;
  renderSlots($('#slots-listen'), round);
  updatePlayButton();
}

function updatePlayButton() {
  const left = round.playsLeft;
  $('#btn-play').disabled = Boolean(playback) || left === 0;
  $('#plays-left').textContent = left === 0 ? 'no plays left' : `${left} play${left === 1 ? '' : 's'} left`;
}

$('#btn-play').addEventListener('click', async () => {
  if (playback || !round.usePlay()) return;
  await soundsReady;
  const slots = $('#slots-listen');
  playback = audio.playWords(round.answers, {
    gapMs: CONFIG.letterGapMs,
    wordGapMs: CONFIG.wordGapMs,
    onLetter: (w, i) => highlightSlot(slots, w, i),
  });
  updatePlayButton();
  await playback.done;
  playback = null;
  updatePlayButton();
});

$('#btn-to-keyboard').addEventListener('click', () => { playback?.stop(); goKeyboard(); });

// ---------- sound keyboard (explore) ----------

buildShardKeyboard($('#kb-explore'), CONFIG.keyboard, (letter) => {
  if (round?.isLetterEnabled(letter)) audio.playLetter(letter);
}, $('#kb-explore-center'));

function goKeyboard(message = '') {
  showScreen('keyboard');
  renderSlots($('#slots-kb'), round);
  updateKeyboard($('#kb-explore'), round);
  renderFuse($('#bomb-kb'), round, CONFIG);
  const msg = $('#kb-message');
  msg.textContent = message;
  msg.hidden = !message;
}

$('#btn-to-guess').addEventListener('click', () => goGuess());

// ---------- guess ----------

buildShardKeyboard($('#kb-guess'), CONFIG.keyboard, (letter) => {
  if (!round?.isLetterEnabled(letter) || typed.length >= round.blankCount) return;
  typed.push(letter);
  if (CONFIG.soundOnTyping) audio.playLetter(letter);
  renderGuess();
}, $('#kb-guess-center'));

function goGuess() {
  typed = [];
  showScreen('guess');
  updateKeyboard($('#kb-guess'), round);
  renderFuse($('#bomb-guess'), round, CONFIG);
  renderGuess();
}

function renderGuess() {
  renderSlots($('#slots-guess'), round, typed);
  $('#btn-submit').disabled = typed.length < round.blankCount;
}

$('#btn-backspace').addEventListener('click', () => { typed.pop(); renderGuess(); });
$('#btn-back-to-sounds').addEventListener('click', () => goKeyboard());

$('#btn-submit').addEventListener('click', () => {
  const result = round.submitGuess(round.composeGuess(typed));
  if (!result.valid) { retrigger($('#slots-guess'), 'is-wrong'); return; }

  if (result.status === 'won') return win();
  if (result.status === 'lost') return lose();

  retrigger($('#slots-guess'), 'is-wrong');
  navigator.vibrate?.(120);
  const n = result.attemptsLeft;
  let message = `WRONG! ${n} attempt${n === 1 ? '' : 's'} left`;
  const right = round.answers.filter((_, w) => result.solved[w]);
  if (right.length) message += ` · ${right.join(' + ').toUpperCase()} is right`;
  setTimeout(() => goKeyboard(message), 500);
});

// ---------- end screens ----------

function win() {
  showScreen('won');
  const { tokens, source, url } = round.entry;
  const el = $('#won-headline');
  el.innerHTML = '';
  tokens.forEach((t) => {
    if (t.pre && el.childNodes.length) el.append(' ');
    const s = document.createElement('span');
    s.textContent = t.text + t.post;
    if (t.role === 'verb') s.className = 'is-verb';
    el.append(s);
  });
  const src = $('#won-source');
  src.textContent = source ? `— ${source}` : '';
  src.href = url || '#';
}

async function lose() {
  const id = roundId;
  audio.playBoom();
  navigator.vibrate?.([300, 100, 600]);
  $('#lost-text').hidden = true;
  showScreen('lost');
  await wait(CONFIG.lossBlackoutMs);
  if (id !== roundId) return;
  $('#lost-answer').textContent = round.answers.join(' + ').toUpperCase();
  $('#lost-text').hidden = false;
}
