// Shake detection with the phone's motion sensor.

/**
 * iPhones ask permission for motion sensors. This MUST be called directly inside a tap handler,
 * before any other await, or iOS refuses. Returns true if motion events can be used.
 */
export async function requestMotionPermission() {
  if (typeof window.DeviceMotionEvent === 'undefined') return false;
  if (typeof DeviceMotionEvent.requestPermission === 'function') {
    try {
      return (await DeviceMotionEvent.requestPermission()) === 'granted';
    } catch {
      return false;
    }
  }
  return true; // Android and others: no prompt needed
}

/**
 * A meter that fills (0 → 1) while the player shakes and slowly drains when they stop.
 * onEnergy(e) is called every frame (use it to animate the words); onFull() once at 1.
 */
export function createShakeMeter({ threshold, energyPerHit, decayPerSecond, decayDelayMs = 0, onEnergy, onFull }) {
  let energy = 0;
  let last = null;
  let gotMotion = false;
  // A phone held in a hand always moves a little; a laptop on a desk with a sensor does not.
  // Count the sensor as usable only once its readings have changed by more than this (m/s²).
  const MOVING = 0.4;
  let first = null;
  let rafId = 0;
  let prevTime = 0;
  let done = false;
  let lastHit = 0;

  function handleMotion(e) {
    const a = e.accelerationIncludingGravity || e.acceleration;
    if (!a || a.x == null) return;
    if (!first) first = { x: a.x, y: a.y, z: a.z };
    if (Math.abs(a.x - first.x) + Math.abs(a.y - first.y) + Math.abs(a.z - first.z) > MOVING) gotMotion = true;
    if (last) {
      const delta = Math.abs(a.x - last.x) + Math.abs(a.y - last.y) + Math.abs(a.z - last.z);
      if (delta > threshold) push(energyPerHit * Math.min(delta / threshold, 3));
    }
    last = { x: a.x, y: a.y, z: a.z };
  }

  function push(amount) {
    if (done) return;
    lastHit = performance.now();
    energy = Math.min(1, energy + amount);
    if (energy >= 1) finish();
  }

  function tick(now) {
    if (done) return;
    const dt = prevTime ? (now - prevTime) / 1000 : 0;
    prevTime = now;
    if (now - lastHit > decayDelayMs) energy = Math.max(0, energy - decayPerSecond * dt);
    onEnergy?.(energy);
    rafId = requestAnimationFrame(tick);
  }

  function stop() {
    window.removeEventListener('devicemotion', handleMotion);
    cancelAnimationFrame(rafId);
  }

  function finish() {
    done = true;
    stop();
    onEnergy?.(1);
    onFull?.();
  }

  return {
    start() {
      window.addEventListener('devicemotion', handleMotion);
      rafId = requestAnimationFrame(tick);
    },
    stop() { done = true; stop(); },
    push,
    /** true once the sensor has shown real movement (a phone in a hand), false on a still laptop */
    hasMotion: () => gotMotion,
    get energy() { return energy; },
  };
}
