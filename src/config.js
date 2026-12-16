// Every number the team might want to tune lives here.
export const CONFIG = {
  // How long the full headline is readable before the screen frosts (ms).
  revealMs: 3000,

  // How many times the player may hear the verb(s). Only on the listen screen, never after a wrong guess.
  maxPlays: 3,

  // How many guesses before the phone "explodes".
  maxAttempts: 3,

  // Letters shown from the start. Words of revealMinLength letters or fewer: none.
  // Longer words: about revealRatio of their letters, at random positions.
  revealMinLength: 5,
  revealRatio: 0.3,

  // Silence between two letter sounds, and between two verbs (ms).
  letterGapMs: 150,
  wordGapMs: 800,

  // Play each letter's sound when the player types it on the guess screen.
  soundOnTyping: true,

  // Length of the black screen after losing (ms).
  lossBlackoutMs: 10000,

  // Shake detection. Raise threshold if it triggers too easily, lower it if it is hard.
  shake: {
    threshold: 12,        // change in acceleration (m/s²) between two sensor readings that counts as a hit
    energyPerHit: 0.04,   // how much each hit fills the meter (1 = explode)
    decayPerSecond: 0.25, // the meter drains when the player stops shaking
    fallbackAfterMs: 1500,// show a "tap to shake" button if no motion sensor answers by then
    tapEnergy: 0.2,       // how much one fallback tap fills the meter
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
    fonts: ['Georgia, serif', "'Arial Black', Impact, sans-serif", "'Courier New', monospace", "'Times New Roman', serif"],
  },
};
