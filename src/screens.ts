// The sheets over the road: title, pause and the end of a shift.
import { SHIFTS } from './rules/config.ts';
import { OVERTIME, type Game } from './rules/game.ts';
import { forget, isOpen, keep, save } from './save.ts';
import { OVERTIMES, REPORTS, REVIEW_WINS, WINS, pick } from './text.ts';
import { setVolumes, sounds } from './view/audio.ts';

const screen = document.querySelector<HTMLElement>('#screen')!;
const STAR = '<path d="M12 1.8l3.1 6.4 7 1-5.1 4.9 1.2 7L12 17.8 5.8 21l1.2-7L1.900 9.200l7-1z"/>';

export const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

const onTap = (selector: string, then: (button: HTMLElement) => void) =>
  screen.querySelectorAll<HTMLElement>(selector).forEach((button) => {
    button.addEventListener('click', () => {
      sounds.tap();
      then(button);
    });
  });

export function close(): void {
  screen.hidden = true;
  screen.innerHTML = '';
}
function open(html: string, isDim: boolean): void {
  screen.hidden = false;
  screen.className = isDim ? 'dim' : '';
  screen.innerHTML = html;
}

/** The first shift that is not covered yet, or overtime. */
export const nextShift = (): number => {
  const next = save.stars.findIndex((stars) => stars === 0);
  return next < 0 ? OVERTIME : next;
};

export function showTitle(shift: number, onStart: (shift: number) => void): void {
  const isNew = save.stars[0] === 0;
  const name = shift === OVERTIME ? 'Overtime' : `Shift ${shift + 1}: ${SHIFTS[shift].name}`;
  const best = save.best ? `Your best: ${clock(save.best)}.` : 'How long can you last?';
  const memo = shift === OVERTIME ? `It never ends. ${best}` : SHIFTS[shift].memo;
  const chips = [...SHIFTS.keys(), OVERTIME].map((i) => {
    const isLocked = !isOpen(i);
    const stars = i === OVERTIME ? '' : '★'.repeat(save.stars[i]);
    const label = i === OVERTIME ? 'Overtime' : `Shift ${i + 1}, ${save.stars[i]} stars`;
    return `<button data-shift="${i}" aria-pressed="${i === shift}" aria-label="${label}${isLocked ? ', locked' : ''}"
      ${isLocked ? 'disabled' : ''}>${i === OVERTIME ? '∞' : i + 1}<small>${stars}</small></button>`;
  });
  open(
    `<h1 id="logo"><small>Sleigh the</small>Line</h1>
    <div class="sheet">
      ${isNew ? '' : `<div class="shifts">${chips.join('')}</div>`}
      <h2>${name}</h2><p>${memo}</p>
      <button class="main">Clock in</button>
    </div>`,
    false,
  );
  onTap('[data-shift]', (button) => showTitle(Number(button.dataset.shift), onStart));
  onTap('.main', () => onStart(shift));
}

export function showPause(actions: { resume(): void; again(): void; leave(): void }): void {
  const slider = (name: 'music' | 'effects', label: string) =>
    `<label class="volume"><span>${label}</span>
      <input type="range" min="0" max="1" step="0.05" value="${save[name]}" data-volume="${name}" /></label>`;
  open(
    `<div class="sheet"><h2>Unpaid break</h2>
      ${slider('music', 'Music')}${slider('effects', 'Effects')}
      <button class="main">Back to work</button>
      <div class="pair"><button class="side" data-do="again">Start again</button>
      <button class="side" data-do="leave">All shifts</button></div>
      <button class="side" data-do="forget">Forget my progress</button>
      <p class="fine">Made with <a href="./licences.txt" target="_blank" rel="noopener">three.js</a>.
      Progress stays in this browser.</p></div>`,
    true,
  );
  screen.querySelectorAll<HTMLInputElement>('[data-volume]').forEach((input) => {
    input.addEventListener('input', () => {
      save[input.dataset.volume as 'music' | 'effects'] = Number(input.value);
      setVolumes(save.music, save.effects);
      keep();
    });
    input.addEventListener('change', () => sounds.tap());
  });
  onTap('.main', actions.resume);
  onTap('[data-do="again"]', actions.again);
  onTap('[data-do="leave"]', actions.leave);
  let isSure = false;
  onTap('[data-do="forget"]', (button) => {
    if (!isSure) {
      isSure = true;
      button.textContent = 'Really forget everything?';
      return;
    }
    forget();
    actions.leave();
  });
}

export function showEnd(
  game: Game,
  isRecord: boolean,
  help: number,
  actions: { next(): void; again(): void; leave(): void },
): void {
  const isWon = game.outcome === 'won';
  const isLast = game.shift === SHIFTS.length - 1;
  const number = (value: string | number, label: string) => `<div><b>${value}</b>${label}</div>`;
  let title = 'Shift covered';
  let line = pick(isLast ? REVIEW_WINS : WINS);
  if (!isWon) {
    title = 'Nobody left';
    line = pick(REPORTS);
  }
  if (game.shift === OVERTIME) {
    title = isRecord ? 'New record' : 'Overtime over';
    line = pick(OVERTIMES);
  }
  const stars = [0, 1, 2].map(
    (i) =>
      `<svg viewBox="0 0 24 24" class="${i < game.stars ? 'on' : ''}" style="animation-delay:${0.15 + i * 0.22}s">${STAR}</svg>`,
  );
  const [second, third] = SHIFTS[game.shift]?.stars ?? [0, 0];
  const wanted = game.stars === 1 ? second : third;
  const more =
    isWon && game.stars < 3
      ? `<p>Finish with ${wanted} elves for ${game.stars + 1} stars.</p>`
      : '';
  const numbers =
    game.shift === OVERTIME
      ? number(clock(game.time), 'lasted') + number(clock(save.best), 'best')
      : isWon
        ? number(game.squad, 'elves left') + number(game.lost, 'elves lost')
        : number(`${Math.round(game.progress * 100)}%`, 'of the shift') +
          number(game.most, 'elves at most');
  const helpLine = help ? `<p>The agency is sending ${help} extra elves.</p>` : '';
  open(
    `<div class="sheet"><h2>${title}</h2>
      ${isWon ? `<div class="stars" role="img" aria-label="${game.stars} of 3 stars">${stars.join('')}</div>` : ''}
      <p>${line}</p>
      <div class="numbers">${numbers}${number(game.killed, 'biscuits broken')}</div>
      ${more}${helpLine}
      <button class="main">${isWon ? (isLast ? 'Work overtime' : 'Next shift') : 'Try again'}</button>
      <div class="pair">${isWon ? '<button class="side" data-do="again">Play again</button>' : ''}
      <button class="side" data-do="leave">All shifts</button></div></div>`,
    true,
  );
  for (let i = 0; i < game.stars; i++) setTimeout(() => sounds.star(i), 250 + i * 220);
  onTap('.main', isWon ? actions.next : actions.again);
  onTap('[data-do="again"]', actions.again);
  onTap('[data-do="leave"]', actions.leave);
}
