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
export function createShakeMeter({ threshold, energyPerHit, decayPerSecond, onEnergy, onFull }) {
  let energy = 0;
  let last = null;
  let gotMotion = false;
  let rafId = 0;
  let prevTime = 0;
  let done = false;

  function handleMotion(e) {
    const a = e.accelerationIncludingGravity || e.acceleration;
    if (!a || a.x == null) return;
    gotMotion = true;
    if (last) {
      const delta = Math.abs(a.x - last.x) + Math.abs(a.y - last.y) + Math.abs(a.z - last.z);
      if (delta > threshold) push(energyPerHit * Math.min(delta / threshold, 3));
    }
    last = { x: a.x, y: a.y, z: a.z };
  }

  function push(amount) {
    if (done) return;
    energy = Math.min(1, energy + amount);
    if (energy >= 1) finish();
  }

  function tick(now) {
    if (done) return;
    const dt = prevTime ? (now - prevTime) / 1000 : 0;
    prevTime = now;
    energy = Math.max(0, energy - decayPerSecond * dt);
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
    hasMotion: () => gotMotion,
    get energy() { return energy; },
  };
}
