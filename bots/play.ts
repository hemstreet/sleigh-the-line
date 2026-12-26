// Plays shifts without a screen.
import { Bot, type Player } from '../src/rules/bot.ts';
import { Game, STEP } from '../src/rules/game.ts';

export function play(shift: number, player: Player | null, seed: number, help = 0): Game {
  const game = new Game({ shift, seed, help });
  const bot = player && new Bot(game, player, seed);
  while (game.outcome === 'playing' && game.time < 600) {
    bot?.think();
    game.step();
  }
  return game;
}

export const SECONDS = (game: Game) => Math.round(game.time / STEP) * STEP;
export const middle = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;
