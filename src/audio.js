// Letter sounds with the Web Audio API (precise timing, works on iOS once unlocked by a tap).
import { LETTERS } from './game.js';
import { SOUND_FOLDER, SOUND_EXTENSIONS, SOUND_OVERRIDES, BOOM_SOUND } from './sound-map.js';
import { findSoundRange } from './trim.js';
import { CONFIG } from './config.js';

let ctx = null;
let master = null;
const buffers = new Map(); // letter (or 'boom') -> AudioBuffer
const playing = new Set();

/** Must be called inside a tap/click handler (browsers block sound until the user interacts). */
export function unlockAudio() {
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

/** Copy only the part of the clip that has sound in it (skips silence before and after). */
function trimmed(buffer) {
  if (!CONFIG.trimSilence) return buffer;
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
  let { start, end } = findSoundRange(channels, buffer.sampleRate, CONFIG.trimSilence);
  const maxSamples = Math.round((CONFIG.maxLetterMs / 1000) * buffer.sampleRate);
  if (CONFIG.maxLetterMs && end - start > maxSamples) end = start + maxSamples;
  if (start === 0 && end === buffer.length) return buffer;
  const out = ctx.createBuffer(buffer.numberOfChannels, end - start, buffer.sampleRate);
  channels.forEach((data, c) => out.copyToChannel(data.subarray(start, end), c));
  return out;
}

/** Try each url in turn; keep the first one that loads. Returns the url used, or null. */
async function loadFirst(key, urls) {
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const decoded = await ctx.decodeAudioData(await res.arrayBuffer());
      buffers.set(key, key === 'boom' ? decoded : trimmed(decoded));
      return url;
    } catch {
      // not found or not a sound file: try the next one
    }
  }
  return null;
}

/** Where to look for a letter's sound: an override, else <folder>/A.mp3, A.wav, a.mp3 … */
function candidates(letter) {
  if (SOUND_OVERRIDES[letter]) return [SOUND_OVERRIDES[letter]];
  const names = [letter.toUpperCase(), letter];
  return names.flatMap((n) => SOUND_EXTENSIONS.map((ext) => `${SOUND_FOLDER}/${n}.${ext}`));
}

/** Load every letter sound. Missing files fall back to placeholder noises. */
export async function loadSounds() {
  const entries = [...LETTERS.map((l) => [l, candidates(l)]), ['boom', [BOOM_SOUND]]];
  const found = await Promise.all(entries.map(([k, urls]) => loadFirst(k, urls)));
  const missing = entries.filter((_, i) => !found[i]).map(([k]) => k);
  console.info('[audio] loaded:', Object.fromEntries(entries.map(([k], i) => [k, found[i] || 'placeholder'])));
  if (missing.length) console.info(`[audio] using placeholder sounds for: ${missing.join(' ')}`);
  return { missing };
}

// ---- placeholder sounds (until the real files are in /public/audio) ----

function synthLetter(letter) {
  const i = Math.max(0, LETTERS.indexOf(letter));
  const sr = ctx.sampleRate;
  const dur = 0.45;
  const buf = ctx.createBuffer(1, Math.floor(sr * dur), sr);
  const d = buf.getChannelData(0);
  const freq = 70 + i * 24;      // each letter a different pitch
  const noiseMix = (i % 3) / 2;  // three rough "noise families": tone, mixed, noise
  for (let n = 0; n < d.length; n++) {
    const t = n / sr;
    const env = Math.exp(-t * 9);
    const tone = Math.sin(2 * Math.PI * freq * t) > 0 ? 1 : -1; // square: harsher, more Russolo
    const noise = Math.random() * 2 - 1;
    d[n] = env * ((1 - noiseMix) * tone * 0.5 + noiseMix * noise) * 0.7;
  }
  return buf;
}

function synthBoom() {
  const sr = ctx.sampleRate;
  const buf = ctx.createBuffer(1, Math.floor(sr * 1.6), sr);
  const d = buf.getChannelData(0);
  let lp = 0;
  for (let n = 0; n < d.length; n++) {
    const t = n / sr;
    lp += 0.06 * ((Math.random() * 2 - 1) - lp); // low-pass the noise for a deep rumble
    d[n] = Math.exp(-t * 2.5) * (lp * 4 + Math.sin(2 * Math.PI * 45 * t) * 0.4);
  }
  return buf;
}

function getBuffer(key) {
  if (!buffers.has(key)) buffers.set(key, key === 'boom' ? synthBoom() : synthLetter(key));
  return buffers.get(key);
}

// ---- playback ----

function startBuffer(buf, when = 0) {
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(master);
  src.start(when);
  playing.add(src);
  src.onended = () => playing.delete(src);
  return src;
}

export function stopAll() {
  playing.forEach((s) => { try { s.stop(); } catch { /* already stopped */ } });
  playing.clear();
}

/** One letter (keyboard). Cuts off the previous sound so letters stay distinguishable. */
export function playLetter(letter) {
  if (!ctx) return;
  stopAll();
  startBuffer(getBuffer(letter));
}

export function playBoom() {
  if (!ctx) return;
  startBuffer(getBuffer('boom'));
}

/**
 * Play one or more words letter by letter, with a longer pause between words.
 * onLetter(w, i) is called as letter i of word w starts, and onLetter(-1, -1) at the end.
 * Returns { done: Promise, stop() }.
 */
export function playWords(words, { gapMs = 150, wordGapMs = 800, onLetter } = {}) {
  stopAll();
  let resolveDone;
  const done = new Promise((r) => { resolveDone = r; });
  if (!ctx) { resolveDone(); return { done, stop() {} }; }

  const timers = [];
  const now = ctx.currentTime;
  let t = now + 0.05;
  words.forEach((word, w) => {
    if (w > 0) t += wordGapMs / 1000;
    [...word].forEach((letter, i) => {
      const buf = getBuffer(letter);
      startBuffer(buf, t);
      timers.push(setTimeout(() => onLetter?.(w, i), (t - now) * 1000));
      t += buf.duration + gapMs / 1000;
    });
  });
  const finish = () => { onLetter?.(-1, -1); resolveDone(); };
  timers.push(setTimeout(finish, (t - now) * 1000));

  return {
    done,
    stop() { timers.forEach(clearTimeout); stopAll(); finish(); },
  };
}
