// Every number the team might want to tune lives here.
export const CONFIG = {
  // How long the full headline is readable before the screen frosts (ms).
  revealMs: 3000,

  // How many times the player may hear the verb(s), in total, on the listen and guess screens.
  maxPlays: 3,
  // Keep "hear the word again" on the guess screen after a wrong guess (still within maxPlays).
  replayAfterWrongGuess: true,

  // How many guesses before the phone "explodes".
  maxAttempts: 3,

  // Letters shown from the start. Words of revealMinLength letters or fewer: none.
  // Longer words: about revealRatio of their letters, at random positions.
  revealMinLength: 5,
  revealRatio: 0.3,

  // Silence between two letter sounds, and between two verbs (ms).
  letterGapMs: 150,
  wordGapMs: 800,

  // Skip the silence at the start and end of each letter sound (set to null to play files as they are).
  // threshold: how quiet counts as silence (0.02 = 2% of full volume); padMs: silence kept on each side.
  trimSilence: { threshold: 0.02, padMs: 30 },
  // Cut any letter sound longer than this (ms), so long verbs don't take forever. 0 = no limit.
  maxLetterMs: 1200,

  // Play each letter's sound when the player types it on the guess screen.
  soundOnTyping: true,

  // Length of the black screen after losing (ms).
  lossBlackoutMs: 10000,

  // Shake detection. Raise threshold if it triggers too easily, lower it if it is hard.
  shake: {
    threshold: 12,        // change in acceleration (m/s²) between two sensor readings that counts as a hit
    energyPerHit: 0.04,   // how much each hit fills the meter (1 = explode)
    decayPerSecond: 0.25, // the meter drains when the player stops shaking…
    decayDelayMs: 0,      // …starting this long after the last shake or tap (0 = at once: tap fast!)
    fallbackAfterMs: 1500,// show a "tap to shake" button if no motion sensor answers by then
    tapEnergy: 0.2,       // how much one fallback tap fills the meter (needs fast tapping)
  },

  // Shard keyboard (see keyboard.js). Each panel row is cut into that many triangles.
  // The number of triangles in a panel must be at least its number of letters.
  keyboard: {
    left: 'abcdefghijklm',
    right: 'nopqrstuvwxyz',
    leftRows: [4, 3, 3, 3],
    rightRows: [3, 3, 4, 3],
    jitter: 0.35, // 0 = regular cuts, 0.5 = very broken
  },

  // Words in freedom: how the surviving nouns and signs are scattered after the explosion.
  freeWords: {
    minRem: 1.1,
    maxRem: 2.8,
    maxRotateDeg: 40,
    fonts: ['var(--font-logo)', 'var(--font-head)', 'var(--font-mono)'],
    colors: ['var(--ink)', 'var(--ink)', 'var(--red)', 'var(--grey)'],
  },

  // The explosion, step by step (ms): how long the free words stay before the verb shatters,
  // how long its letters fly, how long "the verb remains" is shown.
  freeWordsHoldMs: 1600,
  letterBurstMs: 1400,
  remainsHoldMs: 2200,
  explosionDecoys: 18,   // letter fragments from the team's designs flying with the verb's letters
  remainingDecoys: 5,    // fragments that stay among the verb's letters, so it is not given away
  remainsBlurPx: 2,      // blur on the verb's letters in "the verb remains" (0 = sharp, a big hint)
};
