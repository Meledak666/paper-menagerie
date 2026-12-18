# THE PAPER MENAGERIE — Duel of the Folding Court

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Meledak666/paper-menagerie/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Meledak666/paper-menagerie/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

Entry for the make.fun bounty [**Make the best card game**](https://make.fun/bounty/best-card-game-20261218-0000).

A bright origami card battler. You are the Folder; across three lanes —
Garden, River, Summit — your paper creatures duel the folding court's
Madame Crease, Baron Blankpage and THE UNFOLDER. Draft a legendary,
survive three depths, and crown the menagerie.

## The fold that decides duels

Every round the **crease rotates**: one lane becomes a **Mountain fold
(+2 attack)**, the next a **Valley fold (+2 health)**. The same creature
is a different weapon depending on where — and when — you fold it.
The rival's next play is announced as a readable **intent**, so every
hand is a decision you can plan and counter.

- **43 original cards**: 30 creatures, 10 fold-spells, 3 legendaries,
  in four families told apart by colour *and* suit shape — Crane ▲,
  Fox ◆, Turtle ⬢, Moth ●.
- **8 keywords**: Swift, Guard, Thorn, Echo, Unfold, Pierce, Bloom, Mend.
- **A run, not a match**: draft a legendary, carry life and drafted
  cards through three depths, then Endless Depths. Quick Duel and a
  seeded Daily Fold included; three difficulties.
- **All art is geometry**: every creature is folded from SVG polygons in
  `game/js/art.js`. Sound is synthesized WebAudio — koto plucks and
  paper swishes, no files, no network.
- **Readable at a glance**: huge cost/attack/life numerals, glowing
  crease lanes, READY tags, damage numbers, paper-confetti victories.

## Play

Open `game/index.html` in a desktop browser — fully offline, mouse and
keyboard (1–8 hand, Q/W/E lanes, Space end turn, H help, M mute). Or:

```
node serve.ts        # http://localhost:8080
```

## Structure

- `game/js/cards.js` — the catalogue: families, cards, opponents
- `game/js/art.js` — origami polygon art and the paper backdrop
- `game/js/engine.js` — pure duel rules (ink, lanes, crease, keywords)
- `game/js/ai.js` — the rival brain: lethal, trades, spell discipline
- `game/js/audio.js` — synthesized sound
- `game/js/main.js` — table, screens, input, screenshot staging

## Hand-in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`
with the vendored make.fun library in `vendor/makefun-game.ts`.

MIT licensed — see `LICENSE`.
