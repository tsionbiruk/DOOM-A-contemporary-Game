// Small DOM helpers shared by the screens. Placeholder visuals; the look lives in style.css.

export const $ = (sel) => document.querySelector(sel);
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function showScreen(name) {
  document.querySelectorAll('.screen').forEach((s) => {
    s.classList.toggle('is-active', s.dataset.screen === name);
  });
  document.body.dataset.screen = name;
}

/** Blur and lock the keys the round has disabled. */
export function updateKeyboard(container, round) {
  container.querySelectorAll('.key[data-letter]').forEach((key) => {
    const dead = !round.isLetterEnabled(key.dataset.letter);
    key.classList.toggle('is-dead', dead);
    key.setAttribute('aria-disabled', String(dead));
  });
}

/** Draw the verb(s) as slots: shown letters, typed letters, or blanks. One group per verb. */
export function renderSlots(container, round, typed = null) {
  container.innerHTML = '';
  let j = 0;
  round.answers.forEach((word, w) => {
    const group = document.createElement('span');
    group.className = 'slot-word';
    group.classList.toggle('is-solved', round.isSolved(w));
    [...word].forEach((letter, i) => {
      const slot = document.createElement('span');
      slot.className = 'slot';
      if (round.isShown(w, i)) {
        slot.textContent = letter;
        slot.classList.add('is-revealed');
      } else {
        const t = typed ? typed[j++] : '';
        slot.textContent = t || ' ';
        slot.classList.toggle('is-filled', Boolean(t));
      }
      group.append(slot);
    });
    container.append(group);
  });
}

/** Light up the slot whose sound is playing (w = -1 clears). */
export function highlightSlot(container, w, i) {
  container.querySelectorAll('.slot').forEach((el) => el.classList.remove('is-sounding'));
  if (w >= 0) container.children[w]?.children[i]?.classList.add('is-sounding');
}

/** Bomb fuse: hidden until the first wrong guess, then shorter with each one. */
/** Bomb fuse: burns from the left and the bomb grows with each wrong guess (--burnt: 0 → 1). */
export function renderFuse(el, round, config) {
  el.style.setProperty('--burnt', String(round.attemptsUsed / config.maxAttempts));
}

export function retrigger(el, className) {
  el.classList.remove(className);
  void el.offsetWidth; // restart the CSS animation
  el.classList.add(className);
}
