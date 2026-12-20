// Converts the .wav letter sounds to .mp3 (about 10x smaller, so the game loads faster on phones).
//   npm run convert-audio
// Each public/audio/soundeffects/X.wav becomes X.mp3 in the same folder; the original .wav is moved
// to audio-originals/ (outside public/, so it is kept but not put online). Run it again after adding
// new .wav files; letters that already have an .mp3 are skipped.
import { readdirSync, existsSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { join, parse } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ffmpeg from 'ffmpeg-static';

const root = fileURLToPath(new URL('..', import.meta.url));
const folder = join(root, 'public', 'audio', 'soundeffects');
const originals = join(root, 'audio-originals');
const kb = (file) => Math.round(statSync(file).size / 1024);

const wavs = readdirSync(folder).filter((f) => /\.wav$/i.test(f));
if (wavs.length === 0) {
  console.log('No .wav files in public/audio/soundeffects: nothing to convert.');
  process.exit(0);
}
mkdirSync(originals, { recursive: true });

let before = 0;
let after = 0;
for (const file of wavs) {
  const { name } = parse(file);
  const wav = join(folder, file);
  const mp3 = join(folder, `${name}.mp3`);
  if (existsSync(mp3)) {
    console.log(`  skip ${file}: ${name}.mp3 already exists (the game uses the .mp3)`);
    continue;
  }
  // VBR quality 4 (~165 kbit/s): no audible loss for short effects
  execFileSync(ffmpeg, ['-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-q:a', '4', mp3]);
  before += kb(wav);
  after += kb(mp3);
  console.log(`  ${file} (${kb(wav)} KB) -> ${name}.mp3 (${kb(mp3)} KB)`);
  renameSync(wav, join(originals, file));
}
console.log(`\nDone: ${before} KB of .wav became ${after} KB of .mp3. Originals are in audio-originals/.`);
