import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRound, normalizeWord, pickHeadline, pickRevealed } from '../src/game.js';

const config = { maxPlays: 3, maxAttempts: 3, revealMinLength: 5, revealRatio: 0.3 };
const one = { id: 'a', verbs: [{ index: 1, infinitive: 'strike' }] };          // 6 letters
const two = { id: 'b', verbs: [{ index: 1, infinitive: 'hit' }, { index: 5, infinitive: 'kill' }] };
const none = () => 0.99; // a "random" that never matters for short words

test('words of 5 letters or fewer show no letters', () => {
  assert.deepEqual(pickRevealed('kill', config), [false, false, false, false]);
  assert.deepEqual(pickRevealed('shoot', config), [false, false, false, false, false]);
});

test('longer words show some letters at random positions', () => {
  const shown = pickRevealed('investigate', config); // 11 letters * 0.3 -> 3
  assert.equal(shown.filter(Boolean).length, 3);
  const a = pickRevealed('investigate', config, () => 0);
  const b = pickRevealed('investigate', config, () => 0.999);
  assert.notDeepEqual(a, b);
});

test('the answer is the verb in the infinitive', () => {
  const r = createRound(one, config, () => 0);
  assert.deepEqual(r.answers, ['strike']);
  assert.equal(r.blankCount, 6 - 2); // 6 * 0.3 -> 2 shown
});

test('two verbs: both must be guessed', () => {
  const r = createRound(two, config, none);
  assert.deepEqual(r.answers, ['hit', 'kill']);
  assert.equal(r.blankCount, 7);
  assert.deepEqual(r.composeGuess([...'hitkill']), ['hit', 'kill']);
  const res = r.submitGuess(['hit', 'fill']);
  assert.equal(res.correct, false);
  assert.equal(r.isSolved(0), true);   // "hit" stays solved
  assert.equal(r.blankCount, 4);       // only "kill" left to type
  assert.deepEqual(r.composeGuess([...'kill']), ['hit', 'kill']);
  assert.equal(r.submitGuess(['hit', 'kill']).correct, true);
  assert.equal(r.status, 'won');
});

test('only letters the player typed that are in no verb get blurred', () => {
  const r = createRound(two, config, none);
  r.submitGuess(['hat', 'fill']);
  assert.deepEqual([...r.disabledLetters].sort(), ['a', 'f']);
  assert.equal(r.isLetterEnabled('z'), true);
  assert.equal(r.isLetterEnabled('t'), true); // in "hit"
});

test('plays are limited', () => {
  const r = createRound(one, config);
  assert.equal(r.usePlay(), true);
  assert.equal(r.usePlay(), true);
  assert.equal(r.usePlay(), true);
  assert.equal(r.usePlay(), false);
  assert.equal(r.playsLeft, 0);
});

test('wrong length does not cost an attempt', () => {
  const r = createRound(one, config);
  assert.equal(r.submitGuess(['strik']).valid, false);
  assert.equal(r.attemptsLeft, 3);
});

test('three wrong guesses lose', () => {
  const r = createRound(one, config);
  r.submitGuess(['stripe']);
  r.submitGuess(['stroke']);
  assert.equal(r.status, 'playing');
  assert.equal(r.submitGuess(['shrike']).status, 'lost');
  assert.equal(r.submitGuess(['strike']).valid, false);
});

test('a headline without a verb is refused', () => {
  assert.throws(() => createRound({ id: 'x', verbs: [] }, config));
});

test('normalizeWord and pickHeadline', () => {
  assert.equal(normalizeWord("AI's"), 'ais');
  const list = [{ id: 1 }, { id: 2 }, { id: 3 }];
  for (let i = 0; i < 20; i++) assert.equal(pickHeadline(list, { exclude: new Set([1, 2]) }).id, 3);
  assert.ok(pickHeadline(list, { exclude: new Set([1, 2, 3]) }));
});
