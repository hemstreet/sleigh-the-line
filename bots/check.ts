// node bots/check.ts [runs] [shift]: is every shift fair? Exits with 1 if something is not.
import { BEGINNER, PRACTISED, type Habit, type Player } from '../src/rules/bot.ts';
import { ROAD, SHIFTS, SQUAD } from '../src/rules/config.ts';
import { Game, OVERTIME } from '../src/rules/game.ts';
import { Bot } from '../src/rules/bot.ts';
import { middle, play } from './play.ts';

const runs = Number(process.argv[2]) || 200;
const only = process.argv[3] ? Number(process.argv[3]) - 1 : -1;
/** SEED=5000 plays shifts nobody has looked at while tuning. */
const firstSeed = Number(process.env.SEED) || 90_000;
let failures = 0;

function expect(isTrue: boolean, what: string): void {
  if (!isTrue) failures++;
  console.log(`${isTrue ? 'ok    ' : 'FAILED'} ${what}`);
}
const many = (shift: number, player: Player | null, help = 0) =>
  Array.from({ length: runs }, (_, i) => play(shift, player, firstSeed + i, help));
const wins = (games: Game[]) =>
  Math.round((games.filter(({ outcome }) => outcome === 'won').length / games.length) * 100);

function sameAgain(shift: number): boolean {
  const run = () => {
    const game = new Game({ shift, seed: 7 });
    const bot = new Bot(game, BEGINNER, 7);
    let sum = 0;
    for (let i = 0; i < 3000; i++) {
      bot.think();
      game.step();
      sum += game.x + game.squad * 3 + game.foes * 7 + (game.foes ? game.foeD[0] : 0);
    }
    return sum;
  };
  return run() === run();
}

/** Nobody leaves the road, and no number runs away. */
function staysSane(shift: number): boolean {
  for (let seed = 1; seed <= 10; seed++) {
    const game = new Game({ shift, seed });
    const bot = new Bot(game, BEGINNER, seed);
    while (game.outcome === 'playing' && game.time < 200) {
      bot.think();
      game.step();
      const isFine =
        Math.abs(game.x) <= ROAD.half &&
        game.squad >= 0 &&
        game.squad <= SQUAD.most &&
        game.level > 0;
      if (!isFine) return false;
      for (let i = 0; i < game.foes; i++) {
        if (!Number.isFinite(game.foeX[i] + game.foeD[i] + game.foeHealth[i])) return false;
        if (Math.abs(game.foeX[i]) > ROAD.half + 1) return false;
      }
    }
  }
  return true;
}

function checkShift(shift: number): void {
  const name = `${shift + 1} ${SHIFTS[shift].name}`;
  const beginner = many(shift, BEGINNER);
  const practised = many(shift, PRACTISED);
  const least = shift === 0 ? 85 : 55;
  const seconds = middle(practised.map(({ time }) => Math.round(time)));
  const elves = middle(practised.map(({ most }) => most));
  expect(
    wins(beginner) >= least,
    `${name}: a beginner wins ${wins(beginner)}% of first tries (at least ${least}%)`,
  );
  const helped = wins(many(shift, BEGINNER, SQUAD.help));
  expect(helped >= wins(beginner), `${name}: with agency workers ${helped}%`);
  expect(wins(practised) >= 80, `${name}: a practised player wins ${wins(practised)}%`);
  const idle = wins(many(shift, null));
  expect(idle <= 15, `${name}: doing nothing wins ${idle}% (at most 15%)`);
  const habit = (which: Habit) => wins(many(shift, { ...PRACTISED, habit: which }));
  const worst = habit('worst');
  expect(
    worst <= wins(practised) - 20,
    `${name}: always the wrong gate wins ${worst}%, so choosing matters`,
  );
  const tricks: Habit[] = ['left', 'headcount', 'tools', 'times'];
  const shares = tricks.map((which) => `${which} ${habit(which)}%`);
  console.log(`       ${name}: one-track habits: ${shares.join(', ')}`);
  const stars = [1, 2, 3].map(
    (count) => practised.filter((game) => game.stars >= count).length / runs,
  );
  expect(
    stars[2] > 0.08 && stars[2] < 0.75,
    `${name}: three stars for ${Math.round(stars[2] * 100)}% of practised tries`,
  );
  expect(seconds >= 40 && seconds <= 100, `${name}: takes ${seconds} s, up to ${elves} elves`);
  expect(sameAgain(shift), `${name}: the same seed plays the same shift`);
  expect(staysSane(shift), `${name}: nobody leaves the road`);
}

if (only < SHIFTS.length) {
  SHIFTS.forEach((_, shift) => {
    if (only < 0 || only === shift) checkShift(shift);
  });
}
if (only < 0 || only === OVERTIME) {
  const time = (player: Player | null) =>
    middle(many(OVERTIME, player).map((game) => Math.round(game.time)));
  const beginner = time(BEGINNER);
  const idle = time(null);
  expect(beginner > 75 && beginner < 240, `Overtime: a beginner lasts ${beginner} s`);
  expect(idle < beginner * 0.6, `Overtime: doing nothing lasts ${idle} s`);
}
console.log(failures ? `${failures} failed` : 'All fine');
process.exitCode = failures ? 1 : 0;
