// The endless shift: the same parts as the six shifts, dealt by chance and getting tougher.
import { BOMB, CANE, FREEZER, STAPLER, type Beat, type Offer } from './config.ts';

/** Seconds from one pair of gates to the next. */
const ROUND = 10;

export function overtimeRound(round: number, random: () => number): Beat[] {
  const at = round * ROUND;
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];
  const side = random() < 0.5 ? -1 : 1;
  const grown = Math.min(10 + round * 2, 24);
  const tool = pick([STAPLER, CANE, FREEZER, BOMB]);
  const extra: Offer = pick([
    { kind: 'coffee' },
    { kind: 'cannon' },
    { kind: 'blower' },
    { kind: 'tool', tool: pick([STAPLER, CANE, FREEZER, BOMB]) },
  ]);
  const pairs: [Offer, Offer][] = [
    [
      { kind: 'add', count: grown },
      { kind: 'times', count: 2 },
    ],
    [{ kind: 'tool', tool }, extra],
    [
      { kind: 'climb', count: -grown, most: grown * 2 },
      { kind: 'add', count: Math.round(grown * 0.7) },
    ],
  ];
  const beats: Beat[] = [{ at, gates: round ? pick(pairs) : pairs[0] }];
  const size = Math.min(12 + round * 7, 95);
  beats.push({ at: at + 3, crowd: size, side, wide: 2.6 });
  if (round > 1) beats.push({ at: at + 5, soldiers: Math.min(1 + round, 8), side: -side });
  if (round > 2 && random() < 0.7) beats.push({ at: at + 6, sled: 0 });
  if (round > 3 && round % 3 === 0) beats.push({ at: at + 6.5, giant: 0 });
  if (round % 4 === 2) beats.push({ at: at + 4, crate: grown, side: -side });
  if (round > 1) beats.push({ at: at + 7, crowd: size, side: 0, wide: 3.8 });
  // The Regional Manager looks in every now and then.
  if (round % 7 === 6) beats.push({ at: at + 8, boss: true });
  return beats;
}

/** How tough everybody is after so many seconds. */
export const overtimeTough = (seconds: number): number =>
  2.4 + seconds * 0.05 + (seconds / 38) ** 2;
