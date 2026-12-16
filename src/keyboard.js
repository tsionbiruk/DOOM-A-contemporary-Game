// "Shard" keyboard from the team's sketch: two panels of triangular keys with a free middle.
// Each row of a panel is a rectangle cut into triangles (a triangle strip) with slightly
// irregular cuts, so the keys look broken apart. Shapes are seeded: same layout every time.

const NS = 'http://www.w3.org/2000/svg';
const W = 100; // panel width in SVG units
const H = 160; // panel height

function seeded(seed) {
  let s = seed % 2147483647 || 1;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

/** Cut a rectangle into n triangles. Cut points along the top and bottom edges are jittered. */
function stripTriangles(x0, y0, w, h, n, rand, jitter) {
  const nBottom = Math.ceil((n + 2) / 2);
  const nTop = n + 2 - nBottom;
  const xs = (count) => Array.from({ length: count }, (_, k) => {
    if (k === 0) return x0;
    if (k === count - 1) return x0 + w;
    return x0 + (w * k) / (count - 1) + (rand() * 2 - 1) * jitter * (w / (count - 1));
  });
  const bottom = xs(nBottom).map((x) => [x, y0 + h]);
  const top = xs(nTop).map((x) => [x, y0]);
  const seq = [];
  for (let k = 0; k < Math.max(nBottom, nTop); k++) {
    if (k < nBottom) seq.push(bottom[k]);
    if (k < nTop) seq.push(top[k]);
  }
  const tris = [];
  for (let k = 0; k + 2 < seq.length; k++) tris.push([seq[k], seq[k + 1], seq[k + 2]]);
  return tris;
}

function buildPanel(letters, rows, seed, jitter, onKey) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.classList.add('shard-panel');
  const rand = seeded(seed);
  const rowH = H / rows.length;
  const shards = rows.flatMap((n, r) => stripTriangles(0, r * rowH, W, rowH, n, rand, jitter));
  if (shards.length < letters.length) {
    throw new Error(`Keyboard: ${letters.length} letters but only ${shards.length} shards; add triangles to the rows`);
  }
  shards.forEach((tri, k) => {
    const letter = letters[k];
    const g = document.createElementNS(NS, 'g');
    g.classList.add('key');
    const poly = document.createElementNS(NS, 'polygon');
    poly.setAttribute('points', tri.map((p) => p.join(',')).join(' '));
    g.append(poly);
    if (letter) {
      g.dataset.letter = letter;
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', letter);
      const text = document.createElementNS(NS, 'text');
      text.setAttribute('x', ((tri[0][0] + tri[1][0] + tri[2][0]) / 3).toFixed(1));
      text.setAttribute('y', ((tri[0][1] + tri[1][1] + tri[2][1]) / 3).toFixed(1));
      text.textContent = letter;
      g.append(text);
      g.addEventListener('click', () => onKey(letter));
    } else {
      g.classList.add('is-empty');
    }
    svg.append(g);
  });
  return svg;
}

/**
 * Build the keyboard into `container`.
 * layout: { left, right, leftRows, rightRows, jitter } (see config.js). `center`: element for the middle.
 */
export function buildShardKeyboard(container, layout, onKey, center) {
  container.innerHTML = '';
  container.classList.add('shard-kb');
  const mid = document.createElement('div');
  mid.className = 'shard-center';
  if (center) mid.append(center);
  container.append(
    buildPanel([...layout.left], layout.leftRows, 7, layout.jitter, onKey),
    mid,
    buildPanel([...layout.right], layout.rightRows, 13, layout.jitter, onKey),
  );
}
