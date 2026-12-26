// node bots/boss.ts [runs]: how the fights with the Nutcracker in overtime end.
import { BEGINNER, Bot, PRACTISED } from '../src/rules/bot.ts';
import { Game, OVERTIME } from '../src/rules/game.ts';
import { middle } from './play.ts';

const runs = Number(process.argv[2]) || 200;
for (const [name, player] of Object.entries({ beginner: BEGINNER, practised: PRACTISED })) {
  // For his first visit, his second and so on: how many met him, how many saw him fall, and how long it took.
  const met: number[] = [];
  const beaten: number[] = [];
  const seconds: number[][] = [];
  for (let seed = 1; seed <= runs; seed++) {
    const game = new Game({ shift: OVERTIME, seed });
    const bot = new Bot(game, player, seed);
    let visit = -1;
    let since = 0;
    let wasHere = false;
    while (game.outcome === 'playing' && game.time < 600) {
      bot.think();
      game.step();
      const isHere = game.boss >= 0;
      if (isHere && !wasHere) {
        visit++;
        met[visit] = (met[visit] ?? 0) + 1;
        since = game.time;
      }
      if (!isHere && wasHere) {
        beaten[visit] = (beaten[visit] ?? 0) + 1;
        (seconds[visit] ??= []).push(Math.round(game.time - since));
      }
      wasHere = isHere;
    }
  }
  met.forEach((count, visit) => {
    console.log(
      `${name}, visit ${visit + 1}: ${count} of ${runs} met him, ${beaten[visit] ?? 0} beat him, in ${middle(seconds[visit] ?? [])} s`,
    );
  });
}
