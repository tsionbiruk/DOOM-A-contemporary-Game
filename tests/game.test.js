import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRound, normalizeWord, pickHeadline } from '../src/game.js';

const config = { maxPlays: 3, maxAttempts: 3, revealFirstLast: true, blurMode: 'all-absent' };
const entry = { id: 1, headline: 'Drone swarm strikes fuel depot, officials say', verb: 'strikes' };

test('finds the verb and reveals first and last letter', () => {
  const r = createRound(entry, config);
  assert.equal(r.answer, 'strikes');
  assert.equal(r.verbIndex, 2);
  assert.deepEqual(r.revealed, [true, false, false, false, false, false, true]);
  assert.equal(r.blankCount, 5);
  assert.equal(r.composeGuess(['t', 'r', 'i', 'k', 'e']), 'strikes');
});

test('punctuation in the headline does not hide the verb', () => {
  const r = createRound({ id: 2, headline: 'Talks collapse, again.', verb: 'collapse' }, config);
  assert.equal(r.verbIndex, 1);
  assert.equal(normalizeWord("AI's"), 'ais');
});

test('throws if the verb is not in the headline', () => {
  assert.throws(() => createRound({ ...entry, verb: 'bombs' }, config));
});

test('plays are limited', () => {
  const r = createRound(entry, config);
  assert.equal(r.usePlay(), true);
  assert.equal(r.usePlay(), true);
  assert.equal(r.usePlay(), true);
  assert.equal(r.usePlay(), false);
  assert.equal(r.playsLeft, 0);
});

test('correct guess wins', () => {
  const r = createRound(entry, config);
  const res = r.submitGuess('STRIKES');
  assert.equal(res.correct, true);
  assert.equal(r.status, 'won');
});

test('wrong length does not cost an attempt', () => {
  const r = createRound(entry, config);
  assert.equal(r.submitGuess('strike').valid, false);
  assert.equal(r.attemptsLeft, 3);
});

test('all-absent mode blurs every letter not in the verb', () => {
  const r = createRound(entry, config);
  r.submitGuess('stripes');
  assert.equal(r.isLetterEnabled('p'), false);
  assert.equal(r.isLetterEnabled('z'), false);
  assert.equal(r.isLetterEnabled('k'), true);
  assert.equal(r.disabledLetters.size, 26 - new Set('strikes').size);
});

test('guessed-absent mode blurs only wrong letters the player used', () => {
  const r = createRound(entry, { ...config, blurMode: 'guessed-absent' });
  r.submitGuess('stripes');
  assert.deepEqual([...r.disabledLetters], ['p']);
  assert.equal(r.isLetterEnabled('z'), true);
});

test('three wrong guesses lose', () => {
  const r = createRound(entry, config);
  r.submitGuess('stripes');
  r.submitGuess('strokes');
  assert.equal(r.status, 'playing');
  const res = r.submitGuess('shrikes');
  assert.equal(res.status, 'lost');
  assert.equal(r.attemptsLeft, 0);
  assert.equal(r.submitGuess('strikes').valid, false);
});

test('pickHeadline avoids headlines already played', () => {
  const list = [{ id: 1 }, { id: 2 }, { id: 3 }];
  for (let i = 0; i < 20; i++) {
    assert.equal(pickHeadline(list, { exclude: new Set([1, 2]) }).id, 3);
  }
  assert.ok(pickHeadline(list, { exclude: new Set([1, 2, 3]) })); // all played: starts over
});
