// What is remembered between visits.
import { SHIFTS } from './rules/config.ts';
import { openStore } from './store.ts';

export type Save = {
  /** Stars for each shift, 0 to 3. */
  stars: number[];
  /** Longest overtime, in seconds. */
  best: number;
  /** Losses in a row, and on which shift. */
  lostOn: number;
  losses: number;
  /** Hints that have done their job. */
  seen: string[];
  music: number;
  effects: number;
};

const store = openStore<Partial<Save>>('sth.line');

/** Whatever was stored, the game gets something it can use. */
function mend(raw: Partial<Save> | null): Save {
  const number = (value: unknown, normal: number, least: number, most: number) =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.max(least, Math.min(most, value))
      : normal;
  const stars = Array.isArray(raw?.stars) ? raw.stars : [];
  return {
    stars: SHIFTS.map((_, i) => Math.round(number(stars[i], 0, 0, 3))),
    best: number(raw?.best, 0, 0, 86_400),
    lostOn: number(raw?.lostOn, -1, -1, SHIFTS.length),
    losses: number(raw?.losses, 0, 0, 999),
    seen: Array.isArray(raw?.seen) ? raw.seen.filter((one) => typeof one === 'string') : [],
    music: number(raw?.music, 0.6, 0, 1),
    effects: number(raw?.effects, 0.8, 0, 1),
  };
}

export const save: Save = mend(store.get());
export const keep = (): void => void store.set(save);
export const flush = (): void => store.flush();
export function forget(): void {
  const { music, effects } = save;
  Object.assign(save, mend(null), { music, effects });
  keep();
}
/** Progress from another device has arrived. */
export function onNewer(then: () => void): void {
  store.onNewer = (data) => {
    Object.assign(save, mend(data));
    then();
  };
}
export const isOpen = (shift: number): boolean =>
  shift === 0 || (shift < SHIFTS.length ? save.stars[shift - 1] > 0 : save.stars[2] > 0);
