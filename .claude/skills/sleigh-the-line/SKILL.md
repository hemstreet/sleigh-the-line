---
name: sleigh-the-line
description: Work on Sleigh the Line, a browser game about a squad of elves walking through gates. Where things are, how to change the rules, look and sound, how to debug, and what to check before a release.
---

# Working on Sleigh the Line

Three.js and TypeScript, built with Vite. No other libraries in the page, no image or sound files.

## Where things are
| File | What |
|---|---|
| `src/rules/config.ts` | every number, and the six shifts as lists of what comes when |
| `src/rules/overtime.ts` | the endless shift |
| `src/rules/game.ts` | the rules of one shift |
| `src/rules/bot.ts` | computer players |
| `src/main.ts` | the page: starting shifts, the thumb, time, numbers on screen |
| `src/screens.ts`, `src/hints.ts`, `src/text.ts` | menus, hints, jokes |
| `src/save.ts` | what is remembered |
| `src/view/stage.ts` | camera, light, and what every event looks like |
| `src/view/squad.ts`, `horde.ts`, `gates.ts`, `road.ts`, `effects.ts` | drawing |
| `src/view/models.ts`, `materials.ts`, `batch.ts` | shapes, what they are made of, drawing many at once |
| `src/view/audio.ts` | all sounds and the music |

## How it fits together
- The rules run 60 steps a second and know nothing about the page. No `Math.random`, no DOM and no three.js in `src/rules`, so the same seed
  and the same thumb always give the same shift.
- After each step the page reads `game.events`. `stage.show()` turns them into pictures, `handle()` in `main.ts` into sounds and words.
- `x` runs across the road, `d` is how far ahead something is. In the picture that is `z = -d`.
- The squad stands still. The road rolls towards it (`rolled` in `materials.ts`).
- Everything numerous is drawn with `Batch`: `begin()`, `add()` for each one, `end()`.
- Every part of a shape says what it is made of (`KNIT`, `DOUGH`, ...). The material looks up grain, roughness and shine.

## Changing things
- **A new gate**: add a kind to `Offer`, what it does in `take()`, its words in `wordsFor()`, and its worth to the bots in `valueOf()`.
- **A new foe**: a number and a line in `FOES`, a kind of beat, `start()` in `game.ts`, `drawFoe()` in `horde.ts`, `showDeath()` in `stage.ts`.
- **Difficulty**: `tough` of a shift is the health of everybody at its start and end. Change it, then `npm run bots`. `npm run bots:look` shows
  more kinds of players, and `TOUGH=1.2 npm run bots:look` tries everything 20% tougher.

## Debugging
Add these to the address:
- `?shift=6` opens a shift (7 is overtime), `?seed=3` makes it the same every time, `?bot` lets the computer play
- `?stats` shows speed and triangles, `?stress` fills the road, `?quality=0` is what slow phones get

In the console, `__game.skipTo(40)` jumps to second 40, and `__game.game` is the running shift.

## Before a release
1. `npm run check`, `npm run bots` and `npm run test:browser` are all fine.
2. `node tools/shots.ts` and look at the pictures in `shots/`, small screen included.
3. Commit, push `main`, then `npm run release`. The page is on the branch `gh-pages`.

## Style
Humour aims at the company, the bosses and Christmas, never at who people are. No screen shake and no camera zoom. Short words on screen.
