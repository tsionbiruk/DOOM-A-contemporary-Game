import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findSoundRange } from '../src/trim.js';

const SR = 1000; // 1000 samples per second keeps the numbers readable

function clip(silentBefore, loud, silentAfter) {
  return Float32Array.from([
    ...Array(silentBefore).fill(0.001),
    ...Array(loud).fill(0.5),
    ...Array(silentAfter).fill(0.001),
  ]);
}

test('cuts the silent half after a short sound', () => {
  // 0.5 s of sound, then 0.5 s of silence
  const r = findSoundRange([clip(0, 500, 500)], SR, { padMs: 30 });
  assert.deepEqual(r, { start: 0, end: 530 });
});

test('cuts silence before and after', () => {
  const r = findSoundRange([clip(200, 300, 400)], SR, { padMs: 0 });
  assert.deepEqual(r, { start: 200, end: 500 });
});

test('stereo: a sound in either channel counts', () => {
  const left = clip(100, 100, 300);
  const right = clip(0, 500, 0);
  assert.deepEqual(findSoundRange([left, right], SR, { padMs: 0 }), { start: 0, end: 500 });
});

test('an all-silent clip is left whole', () => {
  assert.deepEqual(findSoundRange([clip(500, 0, 0)], SR), { start: 0, end: 500 });
});
