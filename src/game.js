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

/** Split a headline into words, keeping the original text for display. */
export function tokenize(headline) {
  return headline
    .split(/\s+/)
    .filter(Boolean)
    .map((raw, index) => ({ raw, clean: normalizeWord(raw), index }));
}

/** Pick a random headline, avoiding ones already played this session when possible. */
export function pickHeadline(list, { exclude = new Set(), random = Math.random } = {}) {
  const fresh = list.filter((h) => !exclude.has(h.id));
  const pool = fresh.length ? fresh : list;
  return pool[Math.floor(random() * pool.length)];
}

/**
 * One round of the game for one headline.
 * entry: { id, headline, verb, ... }  config: see config.js
 */
export function createRound(entry, config) {
  const answer = normalizeWord(entry.verb);
  if (answer.length < 2) {
    throw new Error(`Headline ${entry.id}: verb "${entry.verb}" is too short`);
  }
  const tokens = tokenize(entry.headline);
  const verbIndex = tokens.findIndex((t) => t.clean === answer);
  if (verbIndex === -1) {
    throw new Error(`Headline ${entry.id}: verb "${entry.verb}" is not a word of the headline`);
  }

  const letters = [...answer];
  const revealed = letters.map(
    (_, i) => config.revealFirstLast && answer.length > 2 && (i === 0 || i === letters.length - 1),
  );
  const answerSet = new Set(letters);
  const disabled = new Set();
  const guesses = [];
  let playsUsed = 0;
  let attemptsUsed = 0;
  let status = 'playing'; // 'playing' | 'won' | 'lost'

  const attemptsLeft = () => config.maxAttempts - attemptsUsed;

  return {
    entry,
    answer,
    tokens,
    verbIndex,
    revealed,
    get status() { return status; },
    get playsLeft() { return Math.max(0, config.maxPlays - playsUsed); },
    get attemptsUsed() { return attemptsUsed; },
    get attemptsLeft() { return attemptsLeft(); },
    get guesses() { return [...guesses]; },
    get disabledLetters() { return new Set(disabled); },
    /** Number of letters the player has to fill in. */
    get blankCount() { return revealed.filter((r) => !r).length; },

    /** Spend one play of the whole verb. Returns false when none are left. */
    usePlay() {
      if (playsUsed >= config.maxPlays) return false;
      playsUsed += 1;
      return true;
    },

    isLetterEnabled(letter) {
      return !disabled.has(letter);
    },

    /** Build the full word from the letters typed into the blanks. */
    composeGuess(blankLetters) {
      let j = 0;
      return letters.map((c, i) => (revealed[i] ? c : blankLetters[j++] ?? '')).join('');
    },

    /**
     * Check a full-word guess.
     * Invalid guesses (wrong length, game over) do not use up an attempt.
     */
    submitGuess(raw) {
      if (status !== 'playing') return { valid: false, reason: 'finished' };
      const guess = normalizeWord(raw);
      if (guess.length !== answer.length) return { valid: false, reason: 'length' };

      attemptsUsed += 1;
      guesses.push(guess);

      if (guess === answer) {
        status = 'won';
        return { valid: true, correct: true, status, attemptsLeft: attemptsLeft(), newlyDisabled: [] };
      }

      const candidates = config.blurMode === 'guessed-absent' ? [...new Set(guess)] : LETTERS;
      const newlyDisabled = candidates.filter((l) => !answerSet.has(l) && !disabled.has(l));
      newlyDisabled.forEach((l) => disabled.add(l));

      if (attemptsUsed >= config.maxAttempts) status = 'lost';
      return { valid: true, correct: false, status, attemptsLeft: attemptsLeft(), newlyDisabled };
    },
  };
}
