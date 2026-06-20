# Order in the Court

**The Honorable Spelling Bee** — an infinite, legal-themed take on the NYT Spelling Bee.

Make words from seven letters. Every word must use the center letter. Climb the bench from **Paralegal** to **Chief Justice**. Hit **New Case** for a fresh puzzle any time — no waiting for tomorrow.

🔗 **Play:** https://benlehrburger.github.io/Honorable-Spelling-Bee/

## Features

- Faithful NYT hex layout, reskinned in courthouse brass & walnut
- Ranks: Paralegal → Associate → Counsel → Partner → Judge → Chief Justice
- Gavel tap on correct words, **Objection!** on misses
- **Past Cases** docket — every puzzle you start is saved locally; click back in to resume
- **Rankings** overlay — tap the score bar to see point thresholds and total words
- **Reveal** — give up on a case and see what you missed
- Never repeats a puzzle you've already played
- Installable as a home-screen app (PWA)

## Run locally

It's a static site — just serve the folder:

```bash
python3 -m http.server 8000
# → http://localhost:8000
```

(Opening `index.html` directly via `file://` won't work — the word list is `fetch()`ed.)

## Word list

`words.txt` is derived from Alan Beale's public-domain **2of12inf** list (part of [12dicts](http://wordlist.aspell.net/12dicts-readme/)) — common English words with full inflections, no proper nouns. To regenerate:

```bash
tr -d '\r' < 2of12inf.txt | sed 's/[%!]$//' | tr A-Z a-z | grep -E '^[a-rt-z]{4,}$' | sort -u > words.txt
```

(filters to ≥4 letters and drops any word containing `s`, since puzzles never include `s`)

## Deploy

Push to `main` and enable **GitHub Pages → Deploy from branch → main / root**. That's it.
