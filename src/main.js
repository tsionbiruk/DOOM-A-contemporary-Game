// Game flow: which screen comes after which. Rules are in game.js, sounds in audio.js.
// Screen numbers in comments refer to the team's Figma frames.
import '@fontsource/anton';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800-italic.css';
import '@fontsource/barlow-condensed/900-italic.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/600.css';
import '@fontsource/ibm-plex-mono/700.css';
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
let againMeter = null;    // shake detector on the "again?" screen

// The team's letter fragments (public/images/letters), flown around in the explosion.
const LETTER_IMAGES = ['A-1', 'A-2', 'A-3', 'A', 'C', 'D', 'E-1', 'E-2', 'E-3', 'E', 'F-1', 'F', 'G', 'H-1', 'H-2', 'H',
  'I-1', 'I', 'L-1', 'L-2', 'L', 'M', 'N', 'O-1', 'O-2', 'O-3', 'O', 'P-1', 'P', 'R-1', 'R-2', 'R-3', 'R', 'S-1', 'S-2',
  'S', 'T', 'V', 'W'];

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

// ---------- 01 start ----------

$('#btn-start').addEventListener('click', () => {
  // Order matters on iPhone: motion permission first, still inside the tap.
  requestMotionPermission();
  audio.unlockAudio();
  soundsReady ??= audio.loadSounds();
  startRound();
});

document.querySelectorAll('[data-action="again"]').forEach((b) => b.addEventListener('click', goAgain));

function startRound() {
  playback?.stop();
  againMeter?.stop();
  const entry = pickHeadline(headlines, { exclude: usedIds });
  usedIds.add(entry.id);
  round = createRound(entry, CONFIG);
  typed = [];
  roundId += 1;
  runHeadlinePhase(roundId);
}

// ---------- 02 headline → 03 shake → 04 explosion → 05 the verb remains ----------

/** Break the headline into short lines, styled like the "scrolling text" frame. */
function buildHeadlineLines(tokens) {
  const sentence = document.createElement('div');
  sentence.className = 'sentence';
  const styles = ['line-a', 'line-b', 'line-c'];
  let line = null;
  let chars = 0;
  const els = tokens.map((t, i) => {
    if (!line || chars >= 14) {
      line = document.createElement('div');
      line.className = `line ${styles[sentence.children.length % styles.length]}`;
      sentence.append(line);
      chars = 0;
    }
    const s = document.createElement('span');
    s.className = 'word';
    s.textContent = t.text + t.post;
    line.append(s);
    chars += t.text.length + 1;
    return s;
  });
  return { sentence, els };
}

async function runHeadlinePhase(id) {
  const stage = $('#stage');
  stage.className = 'stage is-sentence';
  stage.innerHTML = '';
  const { sentence, els } = buildHeadlineLines(round.entry.tokens);
  stage.append(sentence);
  $('#frost').classList.remove('is-frosted');
  $('#btn-fake-shake').hidden = true;
  $('#shake-meter-fill').style.width = '0%';
  showScreen('headline');

  await wait(CONFIG.revealMs);
  if (id !== roundId) return;
  stage.classList.add('is-frosted');
  $('#frost').classList.add('is-frosted');

  await shakePhase(els);
  if (id !== roundId) return;
  await explodeWords(els);
  if (id !== roundId) return;
  await wait(CONFIG.freeWordsHoldMs);
  if (id !== roundId) return;
  await shatterVerbs(id);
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
  $('#shake-meter-fill').style.width = `${Math.round(e * 100)}%`;
  els.forEach((s) => {
    s.style.transform = `translate(${rand() * e * 40}px, ${rand() * e * 40}px) rotate(${rand() * e * 25}deg)`;
  });
  prompt.style.transform = `scale(${1 + e * 0.08}) rotate(${rand() * e * 6}deg)`;
}

/**
 * Step 1 of the explosion: Marinetti's rules, applied to the words on screen.
 * Adjectives/adverbs/articles/punctuation explode; connectors become signs (+ x = > <);
 * nouns survive, joined to their double (TRADE-DEAL), scattered at random in mixed typefaces;
 * verbs turn into the infinitive and gather in the centre.
 */
async function explodeWords(els) {
  audio.playBoom();
  navigator.vibrate?.(250);
  $('#frost').classList.remove('is-frosted');

  const stage = $('#stage');
  const tokens = round.entry.tokens;
  els.forEach((s) => { s.style.transition = 'none'; s.style.transform = ''; });
  stage.classList.remove('is-frosted');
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
    s.style.transition = 'transform 1.1s cubic-bezier(.2,.7,.3,1), opacity 1s, filter 1s, color 1s';

    if (t.role === 'verb') {
      s.textContent = t.infinitive;
      s.classList.add('is-verb-word');
      s.style.fontFamily = 'var(--font-logo)';
      s.style.fontStyle = 'normal';
      s.style.color = 'var(--ink)';
      s.style.transformOrigin = '0 0';
      const row = verbIdx.indexOf(i);
      const tx = W / 2 - s.offsetWidth;
      const ty = H * 0.42 + row * 80;
      s.style.transform = `translate(${tx - x0}px, ${ty - y0}px) scale(2)`;
      s.style.filter = 'blur(6px)'; // the verb arrives unreadable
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

    // a free word: new text, typeface, size, angle, colour, place
    const fw = CONFIG.freeWords;
    s.textContent = t.symbol || pairText.get(i);
    s.classList.add(t.symbol ? 'is-sign' : 'is-noun');
    s.style.fontFamily = pick(fw.fonts);
    s.style.fontStyle = Math.random() < 0.4 ? 'italic' : 'normal';
    if (!t.symbol) s.style.color = pick(fw.colors);
    const wanted = ((fw.minRem + Math.random() * (fw.maxRem - fw.minRem)) * 16) / parseFloat(getComputedStyle(s).fontSize);
    const k = Math.min(wanted, (W * 0.75) / s.offsetWidth); // long noun pairs must still fit the screen, even tilted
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
    s.style.transformOrigin = '0 0';
    s.style.transform = `translate(${best.x - x0}px, ${best.y - y0}px) rotate(${rot}deg) scale(${k})`;
  });
  await wait(1300);
}

/**
 * Step 2 (frames 04–05): the free words fade, the verb breaks into letters that fly
 * among the team's letter fragments, then the fragments settle and "the verb remains":
 * its letters, scrambled and blurred, with a few grey decoys so it is not given away.
 */
async function shatterVerbs(id) {
  const stage = $('#stage');
  const box = stage.getBoundingClientRect();
  const W = box.width;
  const H = box.height;
  const colors = ['var(--ink)', 'var(--ink)', 'var(--red)', 'var(--grey)'];

  // free words leave
  stage.querySelectorAll('.word:not(.is-verb-word)').forEach((s) => { s.style.opacity = '0'; });

  // the verb words become loose letters at the centre
  const verbEls = [...stage.querySelectorAll('.is-verb-word')];
  const letters = [];
  verbEls.forEach((v) => {
    const r = v.getBoundingClientRect();
    [...v.textContent].forEach((ch) => {
      const l = document.createElement('span');
      l.className = 'word is-letter';
      l.textContent = ch.toUpperCase();
      l.style.position = 'absolute';
      l.style.left = `${r.left - box.left + Math.random() * r.width}px`;
      l.style.top = `${r.top - box.top + r.height / 3}px`;
      l.style.fontSize = '2rem';
      l.style.filter = 'blur(6px)';
      stage.append(l);
      letters.push(l);
    });
    v.remove();
  });

  // the team's fragments burst out from the centre with them
  const decoys = Array.from({ length: CONFIG.explosionDecoys }, () => {
    const img = document.createElement('img');
    img.className = 'decoy';
    img.src = `images/letters/${pick(LETTER_IMAGES)}.png`;
    img.alt = '';
    img.style.left = `${W / 2}px`;
    img.style.top = `${H * 0.45}px`;
    stage.append(img);
    return img;
  });

  audio.playBoom();
  navigator.vibrate?.(150);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const flyTo = (el, scale) => {
    el.style.transition = 'transform 0.9s cubic-bezier(.15,.8,.3,1), opacity 0.8s, filter 0.8s, color 0.8s';
    const x = W * (0.08 + Math.random() * 0.8) - parseFloat(el.style.left);
    const y = H * (0.06 + Math.random() * 0.8) - parseFloat(el.style.top);
    el.style.transform = `translate(${x}px, ${y}px) rotate(${rand() * 60}deg) scale(${scale})`;
  };
  letters.forEach((l) => {
    l.style.color = pick(colors);
    l.style.filter = 'blur(0px)';
    flyTo(l, 0.8 + Math.random() * 1.2);
  });
  decoys.forEach((d) => flyTo(d, 1 + Math.random() * 0.6));
  await wait(CONFIG.letterBurstMs);
  if (id !== roundId) return;

  // 05: most fragments fade; the verb's letters gather in a loose column, scrambled
  showScreen('remains');
  const keepDecoys = decoys.slice(0, CONFIG.remainingDecoys);
  decoys.slice(CONFIG.remainingDecoys).forEach((d) => { d.style.opacity = '0'; });
  const pieces = [...letters, ...keepDecoys].sort(() => Math.random() - 0.5);
  pieces.forEach((p, n) => {
    p.style.transition = 'transform 1.2s cubic-bezier(.3,.7,.3,1), opacity 1s, filter 1s, color 1s';
    const x = W * (0.3 + Math.random() * 0.4) - parseFloat(p.style.left);
    const y = H * (0.1 + (n / pieces.length) * 0.65) - parseFloat(p.style.top);
    const scale = p.classList.contains('is-letter') ? 1.4 : 1.3;
    p.style.transform = `translate(${x}px, ${y}px) rotate(${rand() * 35}deg) scale(${scale})`;
    if (p.classList.contains('decoy')) p.style.opacity = '0.45';
    else p.style.filter = `blur(${CONFIG.remainsBlurPx}px)`;
  });
  await wait(CONFIG.remainsHoldMs);
  if (id !== roundId) return;
  pieces.forEach((p) => { p.style.opacity = '0'; });
  await wait(500);
}

// ---------- 06 listen ----------

function goListen() {
  showScreen('listen');
  renderSlots($('#slots-listen'), round);
  $('#letter-count').textContent = `${round.answers.map((a) => a.length).join(' + ')} LETTERS`;
  updatePlayButton();
}

function updatePlayButton() {
  const left = round.playsLeft;
  const busy = Boolean(playback);
  $('#btn-play').disabled = busy || left === 0;
  $('#plays-left').textContent = `${left} / ${CONFIG.maxPlays} LISTENS REMAINING`;
  $('#play-dots').innerHTML = Array.from({ length: CONFIG.maxPlays }, (_, i) => `<span class="${i < left ? '' : 'is-used'}"></span>`).join('');
  $('#waveform').classList.toggle('is-playing', busy);
  // the same plays, on the guess screen
  const replay = $('#btn-replay');
  replay.hidden = round.attemptsUsed > 0 && !CONFIG.replayAfterWrongGuess;
  replay.disabled = busy || left === 0;
  replay.textContent = left === 0 ? 'NO LISTENS LEFT' : `LISTEN (${left})`;
}

/** Play the verb(s) once, lighting up the slots in `slots`. Uses one of the shared plays. */
async function playVerbs(slots) {
  if (playback || !round.usePlay()) return;
  await soundsReady;
  playback = audio.playWords(round.answers, {
    gapMs: CONFIG.letterGapMs,
    wordGapMs: CONFIG.wordGapMs,
    onLetter: (w, i) => highlightSlot(slots, w, i),
  });
  updatePlayButton();
  await playback.done;
  playback = null;
  updatePlayButton();
}

$('#btn-play').addEventListener('click', () => playVerbs($('#slots-listen')));
$('#btn-replay').addEventListener('click', () => playVerbs($('#slots-guess')));
$('#btn-to-guess').addEventListener('click', () => { playback?.stop(); goGuess(); });

// ---------- 08 guess (09/10 after wrong guesses) ----------

buildShardKeyboard($('#kb-guess'), CONFIG.keyboard, (letter) => {
  if (!round?.isLetterEnabled(letter) || typed.length >= round.blankCount) return;
  typed.push(letter);
  playback?.stop(); // typing interrupts the word being played
  if (CONFIG.soundOnTyping) audio.playLetter(letter);
  renderGuess();
}, $('#kb-guess-center'));

function goGuess(message = '', last = '') {
  typed = [];
  showScreen('guess');
  updatePlayButton();
  const msg = $('#guess-message');
  msg.textContent = message;
  msg.hidden = !message;
  const lastEl = $('#guess-last');
  lastEl.textContent = last;
  lastEl.hidden = !last;
  const n = round.attemptsLeft;
  $('#attempts-left').textContent = `${n} ATTEMPT${n === 1 ? '' : 'S'} LEFT`;
  updateKeyboard($('#kb-guess'), round);
  renderFuse($('#bomb-guess'), round, CONFIG);
  renderGuess();
}

function renderGuess() {
  renderSlots($('#slots-guess'), round, typed);
  $('#btn-submit').disabled = typed.length < round.blankCount;
}

$('#btn-backspace').addEventListener('click', () => { typed.pop(); renderGuess(); });
$('#btn-clear').addEventListener('click', () => { typed = []; renderGuess(); });

$('#btn-submit').addEventListener('click', () => {
  playback?.stop();
  const guess = round.composeGuess(typed);
  const result = round.submitGuess(guess);
  if (!result.valid) { retrigger($('#slots-guess'), 'is-wrong'); return; }

  if (result.status === 'won') return win();
  if (result.status === 'lost') return lose();

  retrigger($('#slots-guess'), 'is-wrong');
  retrigger($('#flash'), 'is-flashing');
  navigator.vibrate?.(120);
  const right = round.answers.filter((_, w) => result.solved[w]);
  const message = right.length ? `WRONG GUESS · ${right.join(' + ').toUpperCase()} IS RIGHT` : 'WRONG GUESS';
  setTimeout(() => goGuess(message, `LAST GUESS: ${guess.join(' + ').toUpperCase()}`), 500);
});

// ---------- 11 victory / 12 explosion ----------

/** The original headline, verbs highlighted, with its source link. */
function showHeadline(headlineEl, sourceEl) {
  const { tokens, source, url } = round.entry;
  headlineEl.innerHTML = '';
  tokens.forEach((t) => {
    if (t.pre && headlineEl.childNodes.length) headlineEl.append(' ');
    const s = document.createElement('span');
    s.textContent = t.text + t.post;
    if (t.role === 'verb') s.className = 'is-verb';
    headlineEl.append(s);
  });
  sourceEl.textContent = source ? `— ${source}` : '';
  sourceEl.href = url || '#';
}

function verdict(prefix) {
  $(`#${prefix}-label`).textContent = round.answers.length === 1 ? 'THE VERB WAS' : 'THE VERBS WERE';
  $(`#${prefix}-answer`).textContent = round.answers.join(' + ').toUpperCase();
  showHeadline($(`#${prefix}-headline`), $(`#${prefix}-source`));
}

function win() {
  verdict('won');
  showScreen('won');
}

async function lose() {
  const id = roundId;
  audio.playBoom();
  navigator.vibrate?.([300, 100, 600]);
  $('#lost-text').hidden = true;
  showScreen('lost');
  await wait(CONFIG.lossBlackoutMs);
  if (id !== roundId) return;
  verdict('lost');
  $('#lost-text').hidden = false;
}

// ---------- 13 shake to restart ----------

function goAgain() {
  showScreen('again');
  $('#again-meter-fill').style.width = '0%';
  againMeter?.stop();
  againMeter = createShakeMeter({
    ...CONFIG.shake,
    onEnergy: (e) => { $('#again-meter-fill').style.width = `${Math.round(e * 100)}%`; },
    onFull: () => toStart(),
  });
  againMeter.start();
}

function toStart() {
  againMeter?.stop();
  againMeter = null;
  $('#stage').innerHTML = '';
  showScreen('start');
}

$('#btn-restart').addEventListener('click', toStart);
