// Where the letter sounds are. By default the game finds them by name:
// letter A -> audio/soundeffects/A.mp3, or A.wav, or A.m4a (upper or lower case, first one found).
// So adding a sound = dropping a file named after its letter into public/audio/soundeffects/.
export const SOUND_FOLDER = 'audio/soundeffects';
export const SOUND_EXTENSIONS = ['mp3', 'wav', 'm4a'];

// Only if a sound has a different name or place, give its path here, e.g.  q: 'audio/extra/siren.mp3'
export const SOUND_OVERRIDES = {};

// Played when the sentence explodes and when the player loses (optional: a placeholder boom otherwise).
export const BOOM_SOUND = 'audio/boom.mp3';
