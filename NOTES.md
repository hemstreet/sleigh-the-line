# Notes

## The rules in short
- Elves are both health and firepower. Firepower is headcount to the power of 0.78, so doubling the squad gives about 1.7 times the damage.
- At most 80 elves. The rest cheer, and each one makes the squad fire 1% faster, up to 50%.
- A gate counts for the side the middle of the squad is on. The one you are lined up with is brighter.
- A gate with a number that climbs swallows the shots fired at it. It gains nothing if you do not shoot it, and can cost elves, but never the last.
- Toys walk straight until they are 8 m away and then turn towards the squad. Those that get past the front come in from the side.
- A crowd takes at most 35% of the squad in one second. Sleds and the Nutcracker have their own share, and both show a red lane first.
- After two losses in a row on a shift the agency sends 4 more elves, then 8, then 12.
- Left and right change with every try, so nobody can learn "always left".

## Measured
Bots, 200 tries for each number (`npm run bots`). The beginner decides about every 0.6 s, needs 0.4 s to react, is up to 0.9 m off and picks
the wrong gate or misses a warning in a quarter of all cases. Bots are not people: these numbers show that a shift can be won and that choices matter, not that it
is fun.

| Shift | Takes | Most elves | Beginner, first try | Practised | Doing nothing | Always the wrong gate |
|---|---|---|---|---|---|---|
| 1 Orientation | 47 s | 46 | 87% | 98% | 0% | 2% |
| 2 Tool training | 53 s | 42 | 84% | 99% | 2% | 3% |
| 3 The break room | 59 s | 60 | 62% | 91% | 12% | 31% |
| 4 Right of way | 60 s | 54 | 87% | 95% | 7% | 72% |
| 5 Bulk order | 70 s | 46 | 86% | 97% | 13% | 1% |
| 6 Performance review | 68 s | 80 | 82% | 99% | 8% | 18% |

Overtime: a beginner lasts about 117 s, doing nothing 44 s. The Nutcracker looks in at about 68 s and every 70 s after that. Half of the practised
bots beat him the first time, about one in eight the second time (`node bots/boss.ts`).

Known weak spot: on shift 4 the gates matter little, even the worse ones win often. There it is about dodging.

Speed: 300 toys, 80 elves and two cannons run at 60 frames a second in Chrome on a Mac. Slow devices step down by themselves: fewer pixels, then no
shadows. Not measured on real phones.
