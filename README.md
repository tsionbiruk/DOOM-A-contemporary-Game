# BOOM! — Parole in libertà (phone web game)

A headline flashes, the player shakes the phone, everything but the verb explodes,
and the verb has to be recognised from its sounds of war.

## Run it in VS Code

1. Install **Node.js** (LTS) from nodejs.org, once.
2. Open this folder in VS Code → *Terminal → New Terminal*.
3. `npm install` (first time only)
4. `npm run dev`
5. On your computer, open the `https://localhost:5173` link shown in the terminal.
   On your phone (same Wi-Fi), open the **Network** link, e.g. `https://192.168.1.20:5173`.
   The browser warns about the certificate the first time: choose *Advanced → Proceed*.
   HTTPS is required, or the phone will not give the game its motion sensor.

On a computer there is no motion sensor: after 1.5 s a "tap to shake" button appears.

Other commands:
- `npm test` checks the game rules (`tests/game.test.js`).
- `npm run validate` checks `data/headlines.json` (every verb is in its headline, no duplicates…).
- `npm run build` makes the `dist/` folder to put online (Netlify, Vercel, GitHub Pages) for the QR code.

## Where things are

| File | What it holds | Who edits it |
|---|---|---|
| `src/config.js` | All the numbers: 3 s reveal, 3 plays, 3 attempts, shake sensitivity, keyboard layout, blur rule | anyone |
| `data/headlines.json` | The headlines; each one names its verb | whoever collects the news |
| `src/sound-map.js` + `public/audio/` | Which audio file belongs to which letter | sound team |
| `index.html` | One `<section data-screen="…">` per screen | designers (keep the `id`s) |
| `src/style.css` | The look (placeholder for now) | designers |
| `src/game.js` | The rules only (no visuals): plays, attempts, blurred letters, win/lose | code |
| `src/main.js` | The order of the screens and the animations | code |
| `src/audio.js`, `src/shake.js` | Sound playback, shake detection | code |

## Headline format

```json
{ "id": 9, "headline": "…", "verb": "strikes", "topic": "war", "source": "Reuters", "url": "https://…", "date": "2026-12-15" }
```
`verb` must be written exactly as one word of the headline (case and punctuation do not matter).

## Audio

Put the files in `public/audio/` and pair them with letters in `src/sound-map.js`.
mp3 or m4a work on every phone. Any letter without a file plays a generated placeholder noise,
so the game always works. `boom` is the explosion sound.
