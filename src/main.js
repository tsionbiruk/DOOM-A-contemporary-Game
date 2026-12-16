// Game flow: which screen comes after which. Rules are in game.js, sounds in audio.js.
import './style.css';
import headlines from '../data/headlines.json';
import { CONFIG } from './config.js';
import { createRound, pickHeadline } from './game.js';
import * as audio from './audio.js';
import { requestMotionPermission, createShakeMeter } from './shake.js';
import {
  $, wait, showScreen, buildKeyboard, updateKeyboard, renderSlots, highlightSlot, renderFuse, retrigger,
} from './ui.js';

const usedIds = new Set();
let round = null;
let roundId = 0;          // guards async phases if a new round starts mid-animation
let soundsReady = null;   // Promise from audio.loadSounds()
let typed = [];           // letters typed into the blanks on the guess screen
let wordPlayback = null;  // current playWord() handle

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
  wordPlayback?.stop();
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
  const frost = $('#frost');
  stage.innerHTML = '';
  const spans = round.tokens.map((t) => {
    const s = document.createElement('span');
    s.className = 'word';
    s.textContent = t.raw;
    if (t.index === round.verbIndex) s.classList.add('is-verb');
    stage.append(s);
    return s;
  });
  frost.classList.remove('is-frosted');
  $('#btn-fake-shake').hidden = true;
  showScreen('headline');

  await wait(CONFIG.revealMs);
  if (id !== roundId) return;
  frost.classList.add('is-frosted');

  await shakePhase(spans);
  if (id !== roundId) return;
  await explode(spans);
  if (id !== roundId) return;
  goListen();
}

function shakePhase(spans) {
  return new Promise((resolve) => {
    const prompt = $('#shake-prompt');
    const fakeBtn = $('#btn-fake-shake');
    const meter = createShakeMeter({
      ...CONFIG.shake,
      onEnergy: (e) => jitter(spans, prompt, e),
      onFull: () => { fakeBtn.onclick = null; resolve(); },
    });
    meter.start();
    fakeBtn.onclick = () => meter.push(CONFIG.shake.tapEnergy);
    setTimeout(() => { if (!meter.hasMotion()) fakeBtn.hidden = false; }, CONFIG.shake.fallbackAfterMs);
  });
}

const rand = () => Math.random() * 2 - 1;

function jitter(spans, prompt, e) {
  spans.forEach((s) => {
    s.style.transform = `translate(${rand() * e * 40}px, ${rand() * e * 40}px) rotate(${rand() * e * 25}deg)`;
  });
  prompt.style.transform = `scale(${1 + e * 0.6}) rotate(${rand() * e * 12}deg)`;
}

async function explode(spans) {
  audio.playBoom();
  navigator.vibrate?.(250);
  $('#frost').classList.remove('is-frosted');

  // Measure without the jitter, then animate.
  spans.forEach((s) => { s.style.transition = 'none'; s.style.transform = ''; });
  const box = $('#stage').getBoundingClientRect();
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  const rects = spans.map((s) => s.getBoundingClientRect());

  requestAnimationFrame(() => {
    spans.forEach((s, i) => {
      s.style.transition = 'transform 1s cubic-bezier(.2,.7,.3,1), opacity 1s, filter 1s';
      if (i === round.verbIndex) {
        const r = rects[i];
        const dx = cx - (r.left + r.width / 2);
        const dy = cy - (r.top + r.height / 2);
        s.style.transform = `translate(${dx}px, ${dy}px) scale(2.2)`;
        s.style.filter = 'blur(7px)'; // the verb arrives unreadable ("verb BLUR" sketch)
      } else {
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.max(window.innerWidth, window.innerHeight) * 1.2;
        s.style.transform = `translate(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist}px) rotate(${rand() * 720}deg) scale(${1 + Math.random() * 2})`;
        s.style.opacity = '0';
      }
    });
  });
  await wait(1300);
}

// ---------- listen to the verb ----------

function goListen() {
  showScreen('listen');
  renderSlots($('#slots-listen'), round);
  updatePlayButtons();
}

function updatePlayButtons() {
  const left = round.playsLeft;
  const busy = Boolean(wordPlayback);
  $('#btn-play').disabled = busy || left === 0;
  $('#plays-left').textContent = left === 0 ? 'no plays left' : `${left} play${left === 1 ? '' : 's'} left`;
  $('#btn-replay').disabled = busy || left === 0;
  $('#btn-replay').textContent = `hear the word again (${left})`;
}

async function playVerb(slotsEl) {
  if (wordPlayback || !round.usePlay()) return;
  await soundsReady;
  wordPlayback = audio.playWord(round.answer, {
    gapMs: CONFIG.letterGapMs,
    onLetter: (i) => highlightSlot(slotsEl, i),
  });
  updatePlayButtons();
  await wordPlayback.done;
  wordPlayback = null;
  updatePlayButtons();
}

$('#btn-play').addEventListener('click', () => playVerb($('#slots-listen')));
$('#btn-replay').addEventListener('click', () => playVerb($('#slots-kb')));
$('#btn-to-keyboard').addEventListener('click', () => { wordPlayback?.stop(); goKeyboard(); });

// ---------- sound keyboard (explore) ----------

buildKeyboard($('#kb-explore'), CONFIG.keyboardRows, (letter) => {
  if (round?.isLetterEnabled(letter)) audio.playLetter(letter);
});

function goKeyboard(message = '') {
  showScreen('keyboard');
  renderSlots($('#slots-kb'), round);
  updateKeyboard($('#kb-explore'), round);
  renderFuse($('#bomb-kb'), round, CONFIG);
  updatePlayButtons();
  const msg = $('#kb-message');
  msg.textContent = message;
  msg.hidden = !message;
}

$('#btn-to-guess').addEventListener('click', () => { wordPlayback?.stop(); goGuess(); });

// ---------- guess ----------

buildKeyboard($('#kb-guess'), CONFIG.keyboardRows, (letter) => {
  if (!round?.isLetterEnabled(letter) || typed.length >= round.blankCount) return;
  typed.push(letter);
  if (CONFIG.soundOnTyping) audio.playLetter(letter);
  renderGuess();
});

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
  setTimeout(() => goKeyboard(`WRONG! ${n} attempt${n === 1 ? '' : 's'} left`), 500);
});

// ---------- end screens ----------

function win() {
  showScreen('won');
  const { headline, source } = round.entry;
  const el = $('#won-headline');
  el.innerHTML = '';
  round.tokens.forEach((t) => {
    const s = document.createElement('span');
    s.textContent = `${t.raw} `;
    if (t.index === round.verbIndex) s.className = 'is-verb';
    el.append(s);
  });
  $('#won-source').textContent = source ? `— ${source}` : '';
  el.title = headline;
}

async function lose() {
  const id = roundId;
  audio.playBoom();
  navigator.vibrate?.([300, 100, 600]);
  $('#lost-text').hidden = true;
  showScreen('lost');
  await wait(CONFIG.lossBlackoutMs);
  if (id !== roundId) return;
  $('#lost-answer').textContent = round.answer;
  $('#lost-text').hidden = false;
}
