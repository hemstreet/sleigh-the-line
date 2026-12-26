// One short line at a time, only when it matters, and only until the player has done it.
import { CRATE } from './rules/config.ts';
import type { Game } from './rules/game.ts';
import { keep, save } from './save.ts';

const box = document.querySelector<HTMLElement>('#hint')!;
const hand = document.querySelector<HTMLElement>('#hand')!;

type Hint = {
  name: string;
  words: string;
  isWanted(game: Game): boolean;
  /** Seconds it has to be read before it counts as seen. */
  least: number;
};

const hasOffer = (game: Game, kinds: string[]) =>
  !!game.gates && game.gateD < 40 && game.gates.some(({ kind }) => kinds.includes(kind));

const HINTS: Hint[] = [
  { name: 'drag', words: 'Drag left and right', isWanted: (game) => game.time < 60, least: 0 },
  {
    name: 'gate',
    words: 'Walk through the better gate',
    isWanted: (game) => hasOffer(game, ['add', 'times']),
    least: 2,
  },
  {
    name: 'climb',
    words: 'Shoot this gate to raise its number',
    isWanted: (game) => hasOffer(game, ['climb']),
    least: 2,
  },
  {
    name: 'tool',
    words: 'Everyone gets the tool. The same tool again makes it better',
    isWanted: (game) => hasOffer(game, ['tool']),
    least: 2.5,
  },
  {
    name: 'crate',
    words: 'Elves inside! Shoot the crate open, but do not walk into it',
    isWanted: (game) => game.foeKind.subarray(0, game.foes).includes(CRATE),
    least: 2.5,
  },
  {
    name: 'sled',
    words: 'Get out of the red lane',
    isWanted: (game) => game.sledX.length > 0,
    least: 1.2,
  },
  {
    name: 'boss',
    words: 'Shoot him, and step out of the red lane',
    isWanted: (game) => game.boss >= 0,
    least: 3,
  },
];

let current: Hint | null = null;
let shown = 0;

/** The thumb has moved the squad, so nobody has to explain that again. */
export function hasDragged(): void {
  if (save.seen.includes('drag')) return;
  save.seen.push('drag');
  keep();
}

export function drawHints(game: Game | null, seconds: number): void {
  const isOn = game !== null && game.outcome === 'playing';
  const wanted = isOn
    ? (HINTS.find((hint) => !save.seen.includes(hint.name) && hint.isWanted(game)) ?? null)
    : null;
  if (wanted !== current) {
    // It was up long enough, and what it was about is over.
    if (current && isOn && shown >= current.least && !save.seen.includes(current.name)) {
      if (current.name !== 'drag') save.seen.push(current.name);
      keep();
    }
    current = wanted;
    shown = 0;
    if (wanted) box.textContent = wanted.words;
    box.classList.toggle('off', !wanted);
    hand.hidden = wanted?.name !== 'drag';
  }
  shown += seconds;
}
