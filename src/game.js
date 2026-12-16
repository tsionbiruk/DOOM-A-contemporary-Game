// Pure game rules. No DOM, no audio: this file can be tested on its own (npm test).

export const LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('');

/** Lowercase, strip accents, keep only a–z. "Strikes," -> "strikes" */
export function normalizeWord(word) {
  return String(word)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z]/g, '');
}

/** Pick a random headline, avoiding ones already played this session when possible. */
export function pickHeadline(list, { exclude = new Set(), random = Math.random } = {}) {
  const fresh = list.filter((h) => !exclude.has(h.id));
  const pool = fresh.length ? fresh : list;
  return pool[Math.floor(random() * pool.length)];
}

/**
 * Which letters of a word are shown from the start.
 * Words of revealMinLength letters or fewer: none. Longer words: a few letters at random positions.
 */
export function pickRevealed(word, config, random = Math.random) {
  const shown = [...word].map(() => false);
  if (word.length <= config.revealMinLength) return shown;
  const count = Math.max(1, Math.round(word.length * config.revealRatio));
  const positions = [...word].map((_, i) => i);
  for (let n = 0; n < count; n++) {
    const pick = positions.splice(Math.floor(random() * positions.length), 1)[0];
    shown[pick] = true;
  }
  return shown;
}

/**
 * One round of the game for one headline.
 * entry: { id, headline, tokens, verbs: [{ index, infinitive }] }   config: see config.js
 * The answer is the verb(s) in the infinitive, as in Marinetti's manifesto.
 */
export function createRound(entry, config, random = Math.random) {
  const answers = (entry.verbs || []).map((v) => normalizeWord(v.infinitive)).filter((w) => w.length >= 2);
  if (answers.length === 0) throw new Error(`Headline ${entry.id}: no verb to guess`);

  const revealed = answers.map((w) => pickRevealed(w, config, random));
  const solved = answers.map(() => false);
  const allAnswerLetters = new Set(answers.join(''));
  const disabled = new Set();
  const guesses = [];
  let playsUsed = 0;
  let attemptsUsed = 0;
  let status = 'playing'; // 'playing' | 'won' | 'lost'

  const isShown = (w, i) => solved[w] || revealed[w][i];
  const attemptsLeft = () => config.maxAttempts - attemptsUsed;

  return {
    entry,
    answers,
    get status() { return status; },
    get playsLeft() { return Math.max(0, config.maxPlays - playsUsed); },
    get attemptsUsed() { return attemptsUsed; },
    get attemptsLeft() { return attemptsLeft(); },
    get guesses() { return guesses.map((g) => [...g]); },
    get disabledLetters() { return new Set(disabled); },

    /** Is letter i of word w shown (revealed at the start, or the word was already guessed)? */
    isShown,
    isSolved: (w) => solved[w],

    /** Number of letters the player has to type (over all unsolved words). */
    get blankCount() {
      return answers.reduce((sum, word, w) => sum + [...word].filter((_, i) => !isShown(w, i)).length, 0);
    },

    /** Spend one play of the verb(s). Returns false when none are left. */
    usePlay() {
      if (playsUsed >= config.maxPlays) return false;
      playsUsed += 1;
      return true;
    },

    isLetterEnabled(letter) {
      return !disabled.has(letter);
    },

    /** Build the full words from the letters typed into the blanks (in reading order). */
    composeGuess(typed) {
      let j = 0;
      return answers.map((word, w) => [...word].map((c, i) => (isShown(w, i) ? c : typed[j++] ?? '')).join(''));
    },

    /**
     * Check a guess: an array with one word per verb.
     * Words guessed right stay solved for the next attempts.
     * Letters the player typed that are in none of the verbs get blurred out.
     * Invalid guesses (wrong length, game over) do not use up an attempt.
     */
    submitGuess(words) {
      if (status !== 'playing') return { valid: false, reason: 'finished' };
      const guess = words.map(normalizeWord);
      if (guess.length !== answers.length || guess.some((g, w) => g.length !== answers[w].length)) {
        return { valid: false, reason: 'length' };
      }

      attemptsUsed += 1;
      guesses.push(guess);

      const typedLetters = new Set();
      guess.forEach((g, w) => [...g].forEach((c, i) => { if (!isShown(w, i)) typedLetters.add(c); }));
      guess.forEach((g, w) => { if (g === answers[w]) solved[w] = true; });

      if (solved.every(Boolean)) {
        status = 'won';
        return { valid: true, correct: true, status, attemptsLeft: attemptsLeft(), newlyDisabled: [], solved: [...solved] };
      }

      const newlyDisabled = [...typedLetters].filter((l) => !allAnswerLetters.has(l) && !disabled.has(l));
      newlyDisabled.forEach((l) => disabled.add(l));

      if (attemptsUsed >= config.maxAttempts) status = 'lost';
      return { valid: true, correct: false, status, attemptsLeft: attemptsLeft(), newlyDisabled, solved: [...solved] };
    },
  };
}
