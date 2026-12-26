// node bots/look.ts [runs]: how each kind of player does on each shift. For tuning; bots/check.ts judges.
import { BEGINNER, PRACTISED, type Habit, type Player } from '../src/rules/bot.ts';
import { CHASE, SHIFTS } from '../src/rules/config.ts';
import { OVERTIME } from '../src/rules/game.ts';
import { middle, play } from './play.ts';

// TOUGH=2 makes everybody twice as tough. SHIFT=3 plays only the third shift.
const tough = Number(process.env.TOUGH) || 1;
for (const plan of SHIFTS) plan.tough = [plan.tough[0] * tough, plan.tough[1] * tough];
Object.assign(CHASE, JSON.parse(process.env.CHASE ?? '{}'));
const only = process.env.SHIFT ? Number(process.env.SHIFT) - 1 : -1;
const runs = Number(process.argv[2]) || 60;
const with_ = (habit: Habit): Player => ({ ...PRACTISED, habit });
const players: [string, Player | null][] = [
  ['beginner', BEGINNER],
  ['practised', PRACTISED],
  ['nobody', null],
  ['random', with_('random')],
  ['left', with_('left')],
  ['worst', with_('worst')],
  ['headcount', with_('headcount')],
  ['tools', with_('tools')],
  ['times', with_('times')],
  ['noShoot', with_('noShoot')],
];
for (let shift = 0; shift < SHIFTS.length; shift++) {
  if (only >= 0 && shift !== only) continue;
  const cells = players.map(([name, player]) => {
    const games = Array.from({ length: runs }, (_, i) => play(shift, player, 1000 + i));
    const won = games.filter(({ outcome }) => outcome === 'won');
    const share = Math.round((won.length / runs) * 100);
    const isMain = name === 'beginner' || name === 'practised';
    const ends = won.map(({ squad }) => squad).sort((a, b) => a - b);
    const at = (q: number) => ends[Math.floor(ends.length * q)];
    const more = isMain
      ? ` (${middle(games.map(({ time }) => Math.round(time)))} s, ends ${at(0.2)}/${at(0.5)}/${at(0.8)}, most ${middle(games.map(({ most }) => most))}, lost at ${middle(games.filter(({ outcome }) => outcome === 'lost').map(({ time }) => Math.round(time)))})`
      : '';
    return `${name} ${share}%${more}`;
  });
  console.log(`${shift + 1} ${cells.join(' | ')}`);
}
for (const [name, player] of only === SHIFTS.length || only < 0 ? players.slice(0, 3) : []) {
  const games = Array.from({ length: runs }, (_, i) => play(OVERTIME, player, 1000 + i));
  console.log(`overtime ${name}: ${middle(games.map(({ time }) => Math.round(time)))} s`);
}
