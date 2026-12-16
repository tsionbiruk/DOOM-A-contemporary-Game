// Every number the team might want to tune lives here.
export const CONFIG = {
  // How long the full headline is readable before the screen frosts (ms).
  revealMs: 3000,

  // How many times the player may hear the whole verb.
  maxPlays: 3,

  // How many guesses before the phone "explodes".
  maxAttempts: 3,

  // Show the first and last letter of the verb (B _ _ M), as in the sketches.
  revealFirstLast: true,

  // After a wrong guess, which keys get blurred out:
  //  'all-absent'     -> every letter that is NOT in the verb (big help after attempt 1)
  //  'guessed-absent' -> only letters the player typed that are not in the verb (like Wordle)
  blurMode: 'all-absent',

  // Silence between two letter sounds when the verb plays (ms).
  letterGapMs: 150,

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

  // Keyboard layout: one string per row. Change freely to redesign the keyboard.
  keyboardRows: ['abcdefg', 'hijklmn', 'opqrstu', 'vwxyz'],
};
