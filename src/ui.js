// Small DOM helpers shared by the screens. Placeholder visuals; the look lives in style.css.

export const $ = (sel) => document.querySelector(sel);
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function showScreen(name) {
  document.querySelectorAll('.screen').forEach((s) => {
    s.classList.toggle('is-active', s.dataset.screen === name);
  });
  document.body.dataset.screen = name;
}

/** Build a custom keyboard from rows like ['abcdefg', ...]. onKey(letter) on press. */
export function buildKeyboard(container, rows, onKey) {
  container.innerHTML = '';
  rows.forEach((row) => {
    const rowEl = document.createElement('div');
    rowEl.className = 'kb-row';
    [...row].forEach((letter) => {
      const key = document.createElement('button');
      key.type = 'button';
      key.className = 'key';
      key.dataset.letter = letter;
      key.textContent = letter;
      key.addEventListener('click', () => onKey(letter));
      rowEl.append(key);
    });
    container.append(rowEl);
  });
}

/** Blur and lock the keys the round has disabled. */
export function updateKeyboard(container, round) {
  container.querySelectorAll('.key').forEach((key) => {
    const dead = !round.isLetterEnabled(key.dataset.letter);
    key.disabled = dead;
    key.classList.toggle('is-dead', dead);
  });
}

/** Draw the verb as slots: revealed letters, typed letters, or blanks. */
export function renderSlots(container, round, typed = null) {
  container.innerHTML = '';
  let j = 0;
  [...round.answer].forEach((letter, i) => {
    const slot = document.createElement('span');
    slot.className = 'slot';
    if (round.revealed[i]) {
      slot.textContent = letter;
      slot.classList.add('is-revealed');
    } else {
      const t = typed ? typed[j++] : '';
      slot.textContent = t || ' ';
      slot.classList.toggle('is-filled', Boolean(t));
    }
    container.append(slot);
  });
}

/** Light up the slot whose sound is playing (-1 clears). */
export function highlightSlot(container, index) {
  [...container.children].forEach((el, i) => el.classList.toggle('is-sounding', i === index));
}

/** Bomb fuse: hidden until the first wrong guess, then shorter with each one. */
export function renderFuse(el, round, config) {
  el.hidden = round.attemptsUsed === 0;
  el.style.setProperty('--fuse', String(round.attemptsLeft / config.maxAttempts));
}

export function retrigger(el, className) {
  el.classList.remove(className);
  void el.offsetWidth; // restart the CSS animation
  el.classList.add(className);
}
