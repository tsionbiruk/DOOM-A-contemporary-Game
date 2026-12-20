// Finds where the sound really is in a clip, so silence before and after it can be skipped.
// Pure function (no browser needed), tested in tests/trim.test.js.

/**
 * channels: array of Float32Array (one per channel), values between -1 and 1.
 * threshold: loudness below which a sample counts as silence (0.02 = 2% of full volume).
 * padMs: a little silence kept on each side so the sound does not start or end too abruptly.
 * Returns { start, end } in samples. A clip that is all silence is returned whole.
 */
export function findSoundRange(channels, sampleRate, { threshold = 0.02, padMs = 30 } = {}) {
  const length = channels[0]?.length ?? 0;
  const loud = (i) => channels.some((c) => Math.abs(c[i]) > threshold);
  let start = 0;
  while (start < length && !loud(start)) start++;
  if (start === length) return { start: 0, end: length };
  let end = length - 1;
  while (end > start && !loud(end)) end--;
  const pad = Math.round((padMs / 1000) * sampleRate);
  return { start: Math.max(0, start - pad), end: Math.min(length, end + 1 + pad) };
}
