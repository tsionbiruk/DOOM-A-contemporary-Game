# BOOM! — Parole in libertà (phone web game)

A real news headline (war or AI) flashes for 3 seconds. The player shakes the phone and the
sentence is freed by Marinetti's rules: adjectives, adverbs, articles and punctuation explode,
connecting words become signs (+ x = > <), nouns fly free in pairs (PRISONER-SWAP), and the verbs
turn into the infinitive. The player listens to the verbs (each letter is a sound of war), matches
sounds to letters on the shard keyboard, and has 3 attempts to guess them before the phone explodes.

## Run it in VS Code

1. Install **Node.js** (LTS) from nodejs.org, once.
2. Open this folder in VS Code → *Terminal → New Terminal*.
3. `npm install` (first time only)
4. `npm run fetch-news` (gets today's headlines; run it again any day)
5. `npm run dev`
6. On your computer, open the `https://localhost:5173` link shown in the terminal.
   On your phone (same Wi-Fi), open the **Network** link, e.g. `https://192.168.1.20:5173`.
   The browser warns about the certificate the first time: choose *Advanced → Proceed*.
   HTTPS is required, or the phone will not give the game its motion sensor.

On a computer there is no motion sensor: after 1.5 s a "tap to shake" button appears.

Other commands:
- `npm test` checks the game rules and the grammar step.
- `npm run validate` checks `public/headlines.json`.
- `npm run build` makes the `dist/` folder to put online.

The project is a git repository: in VS Code, the *Source Control* panel shows every change between versions.

## Today's news, every day (GitHub Pages)

`.github/workflows/update-news.yml` fetches the headlines every morning, saves them, and publishes
the game. To turn it on: put this folder in a GitHub repository, then *Settings → Pages → Source:
GitHub Actions*. The game's address (for the QR code) appears in the *Actions* tab after the first run.
You can also run it by hand there (*Update news and deploy → Run workflow*).

## How headlines are chosen

`scripts/fetch-news.js` reads the feeds in `scripts/feeds.js` (Al Jazeera, NPR, BBC, Guardian,
New York Times, The Verge), keeps headlines about war or AI from the last 10 days (up to 200),
and tags the grammar of each one with `scripts/lib/tag-headline.js`.

- **Verbs:** if a headline has 2 verbs or fewer, all are used. With more, the most important are
  kept (kill, die, strike… are ranked in `scripts/lib/verb-ranks.js`; edit freely).
- **Skipped on purpose:** questions, opinion pieces, very short or long headlines, and headlines whose
  grammar is unclear ("missile hits base": is "hits" a verb or a noun?). Grammar taggers are trained
  on ordinary sentences and misread headlines, so the script drops doubtful ones instead of guessing.

### Known limit: finding the verb in a headline

Headlines use a compressed grammar ("Russia hits Ukraine", "Death toll rises to 18") that fools
language tools: they often read a verb ending in -s as a plural noun. To deal with this:

- the main tagger (wink-nlp) is backed by **repair rules written for headline grammar** in
  `scripts/lib/tag-headline.js`, plus a second tagger (compromise) as a check;
- any headline the script is **unsure about is skipped**, not guessed (there are plenty of others).

Tested on 20 real headlines (Al Jazeera, NPR, 14–16 Dec 2026; kept in `tests/fixtures/sample-feed.xml`):
every verb the script picked was correct. It does sometimes **miss** a verb: in "Cyberattack leaves
shelves empty and halts online shopping…", "halts" stayed on screen as a noun. That is harmless (it
only adds a free word; it never makes the answer wrong), but the tagging is not guaranteed perfect.
If a wrong verb ever shows up, add the headline to `tests/tagger.test.js` and adjust the rules.

## Where things are

| File | What it holds | Who edits it |
|---|---|---|
| `src/config.js` | All the numbers: reveal time, plays, attempts, letters shown, shake sensitivity, keyboard shape, free-word sizes | anyone |
| `scripts/feeds.js` | News sources and the war / AI keywords | anyone |
| `src/sound-map.js` + `public/audio/` | Which audio file belongs to which letter | sound team |
| `index.html` | One `<section data-screen="…">` per screen | designers (keep the `id`s) |
| `src/style.css` | The look (placeholder for now) | designers |
| `src/keyboard.js` | The shard keyboard (triangles cut from each row) | code |
| `src/game.js` | The rules only: plays, attempts, letters shown, blurred letters, win/lose | code |
| `src/main.js` | The order of the screens and the explosion | code |

## Audio

Put the files in `public/audio/` and pair them with letters in `src/sound-map.js`.
mp3 or m4a work on every phone. Any letter without a file plays a generated placeholder noise,
so the game always works. `boom` is the explosion sound.
