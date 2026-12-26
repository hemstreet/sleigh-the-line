// The page: starts shifts, reads the thumb, keeps time and shows the numbers.
import './style.css';
import { BOSS, CRATE, GATES, ROAD, SHIFTS, SQUAD, TOOLS } from './rules/config.ts';
import { Bot, PRACTISED } from './rules/bot.ts';
import { EVENT, Game, OVERTIME, STEP, shape, type Event } from './rules/game.ts';
import { drawHints, hasDragged } from './hints.ts';
import { flush, keep, onNewer, save } from './save.ts';
import { clock, close, nextShift, showEnd, showPause, showTitle } from './screens.ts';
import { playMusic, setVolumes, sounds, suspend, unlock } from './view/audio.ts';
import { Stage } from './view/stage.ts';

type State = 'title' | 'playing' | 'paused' | 'ending' | 'ended';

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const frame = find('#game');
const canvas = find<HTMLCanvasElement>('#view');
const hud = find('#hud');
const track = find('#track');
const label = [...track.querySelectorAll<HTMLElement>('#label span')];
const fill = find('#fill');
const count = find('#count');
const countText = count.querySelector('b')!;
const tags = find('#tags');
const hint = find('#hint');
const stats = find('#stats');

// For tests and tuning: ?seed=3 plays the same shift every time, ?shift=6 opens that one, ?stress fills the road.
const asked = new URLSearchParams(location.search);
// ?bot lets a computer player do it.
const isStress = asked.has('stress');
const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const stage = new Stage(canvas);
let quality = Number(asked.get('quality') ?? 2);
let state: State = 'title';
let game = new Game({ shift: 0, seed: 1 });
let wasX = 0;
let help = 0;
let left = 0;
let streak = 0;
let streakLeft = 0;
let endWait = 0;
let heldKeys = 0;
let bot: Bot | null = null;

function resize(): void {
  stage.resize(frame.clientWidth, frame.clientHeight);
}

// ---- shifts ----

/** After two losses in a row on the same shift, the agency sends some elves along. */
const helpFor = (shift: number): number =>
  shift < SHIFTS.length && save.lostOn === shift && save.losses >= 2
    ? Math.min(SQUAD.helpMost, (save.losses - 1) * SQUAD.help)
    : 0;

function start(shift: number): void {
  const seed = asked.has('seed') ? Number(asked.get('seed')) : (Math.random() * 2 ** 31) | 0;
  help = helpFor(shift);
  game = new Game({ shift, seed, help, stress: isStress });
  bot = asked.has('bot') ? new Bot(game, PRACTISED, seed) : null;
  wasX = left = streak = 0;
  shownSquad = game.squad;
  shownText = '';
  stage.reset(game);
  tags.innerHTML = '';
  crateTags.clear();
  state = 'playing';
  hud.hidden = count.hidden = false;
  close();
  if (bot) hasDragged();
  if (help) pop(`+${help} agency elves`, 'good', 0, 2.4, -2);
}

function toTitle(shift = nextShift()): void {
  state = 'title';
  hud.hidden = count.hidden = true;
  tags.innerHTML = '';
  crateTags.clear();
  game = new Game({ shift: 0, seed: 1, help: 11 });
  wasX = 0;
  stage.reset(game);
  showTitle(shift, start);
}

function pause(): void {
  if (state !== 'playing') return;
  state = 'paused';
  suspend();
  flush();
  showPause({
    resume,
    again: () => start(game.shift),
    leave: () => toTitle(game.shift < SHIFTS.length ? game.shift : undefined),
  });
}
function resume(): void {
  if (state !== 'paused') return;
  state = 'playing';
  close();
  unlock();
}

function finish(): void {
  state = 'ended';
  const isWon = game.outcome === 'won';
  let isRecord = false;
  if (game.shift === OVERTIME) {
    isRecord = game.time > save.best;
    save.best = Math.max(save.best, game.time);
  } else if (isWon) {
    save.stars[game.shift] = Math.max(save.stars[game.shift], game.stars);
    save.losses = 0;
  } else {
    save.losses = save.lostOn === game.shift ? save.losses + 1 : 1;
    save.lostOn = game.shift;
  }
  keep();
  flush();
  hud.hidden = count.hidden = true;
  showEnd(game, isRecord, isWon ? 0 : helpFor(game.shift), {
    next: () => start(Math.min(OVERTIME, game.shift + 1)),
    again: () => start(game.shift),
    leave: () => toTitle(),
  });
}

// ---- words over the road ----

let shownSquad = 0;
let shownText = '';
const crateTags = new Map<number, HTMLElement>();

function pop(words: string, look: string, x: number, y: number, z: number): void {
  if (tags.querySelectorAll('.pop').length > 9) return;
  const tag = document.createElement('div');
  tag.className = `tag pop ${look}`;
  tag.innerHTML = '<b></b>';
  tag.firstElementChild!.textContent = words;
  tags.append(tag);
  put(tag, x, y, z);
  setTimeout(() => tag.remove(), 900);
}

/** Centres a tag on a spot of the road and keeps it inside the picture. */
function put(tag: HTMLElement, x: number, y: number, z: number): void {
  const at = stage.project(x, y, z);
  // Nothing hides behind a hint.
  const lowest = frame.clientHeight - (hint.classList.contains('off') ? 8 : 92);
  const half = tag.offsetWidth / 2 + 8;
  const inside = Math.max(half, Math.min(frame.clientWidth - half, at.x));
  tag.style.transform = `translate(${inside.toFixed(1)}px, ${Math.min(lowest, at.y).toFixed(1)}px) translate(-50%, -100%)`;
}

function drawNumbers(x: number): void {
  if (game.squad !== shownSquad) {
    count.className = '';
    void count.offsetWidth;
    count.className = game.squad > shownSquad ? 'up' : 'down';
    shownSquad = game.squad;
  }
  if (countText.textContent !== `${game.squad}`) countText.textContent = `${game.squad}`;
  // Under the last row, where it hides nobody.
  put(count, x, 0, shape(game.squad).rows * SQUAD.spacing + 1.5);

  const live = new Set<number>();
  for (let i = 0; i < game.foes; i++) {
    if (game.foeKind[i] !== CRATE || game.foeD[i] > 38) continue;
    const id = game.foeId[i];
    live.add(id);
    let tag = crateTags.get(id);
    if (!tag) {
      tag = document.createElement('div');
      tag.className = 'tag';
      tag.textContent = `+${game.foeAim[i]}`;
      tags.append(tag);
      crateTags.set(id, tag);
    }
    put(tag, game.foeX[i], 2.5, -game.foeD[i]);
  }
  for (const [id, tag] of crateTags) {
    if (live.has(id)) continue;
    tag.remove();
    crateTags.delete(id);
  }

  const isReview = game.boss >= 0;
  track.classList.toggle('boss', isReview);
  const share = isReview
    ? game.foeHealth[game.boss] / game.foeFull[game.boss]
    : game.shift === OVERTIME
      ? (game.time % 60) / 60
      : game.progress;
  fill.style.transform = `scaleX(${Math.max(0, share).toFixed(3)})`;
  const name = isReview
    ? 'The Nutcracker, Regional Manager'
    : game.shift === OVERTIME
      ? `Overtime ${clock(game.time)}`
      : `Shift ${game.shift + 1}`;
  const tool = isReview ? '' : `${TOOLS[game.tool].name} ${'●'.repeat(game.level)}`;
  if (`${name}${tool}` !== shownText) {
    shownText = `${name}${tool}`;
    label[0].textContent = name;
    label[1].textContent = tool;
  }
}

// ---- what happened ----

function handle(event: Event): void {
  const { kind, x, d, a, b } = event;
  stage.show(event, game);
  if (kind === EVENT.volley) sounds.shoot(a);
  else if (kind === EVENT.death) {
    if (a === 0) {
      streak++;
      streakLeft = 0.7;
      sounds.crumble(streak);
    } else sounds.crash();
    if (a === BOSS) sounds.blast();
  } else if (kind === EVENT.blast || kind === EVENT.cannon) sounds.blast();
  else if (kind === EVENT.freeze) sounds.freeze();
  else if (kind === EVENT.joined) {
    sounds.joined(a);
    pop(b ? `×${b}` : `+${a}`, 'good', x, 3.1, 0);
  } else if (kind === EVENT.crateOpen) {
    sounds.joined(a);
    pop(`+${a}`, 'good', x, 2.2, -d);
  } else if (kind === EVENT.cheer) pop('Full! The rest cheer', 'kit', 0, 5, 0);
  else if (kind === EVENT.lost) {
    sounds.lost(a);
    if (a > 1) pop(`−${a}`, 'bad', x, 2.2, -Math.max(0, d));
  } else if (kind === EVENT.tool) {
    sounds.newTool();
    pop(b > 1 ? `${TOOLS[a].name} ${b}` : TOOLS[a].name, 'kit', x, 3.1, 0);
  } else if (kind === EVENT.coffee) {
    sounds.newTool();
    pop('Coffee!', 'kit', x, 3.1, 0);
  } else if (kind === EVENT.cart) {
    sounds.newTool();
    pop(a ? 'Snow blower!' : 'Cannon!', 'kit', x, 3.1, 0);
  } else if (kind === EVENT.climb) sounds.climb(Math.max(0, a) / 30);
  else if (kind === EVENT.climbed) sounds.climbed();
  else if (kind === EVENT.sledWarning || kind === EVENT.mark) sounds.warn();
  else if (kind === EVENT.sledHit) sounds.crash();
  else if (kind === EVENT.slam || kind === EVENT.bump) sounds.slam();
  else if (kind === EVENT.bossHere) sounds.boss();
  else if (kind === EVENT.won) {
    sounds.won();
    stage.cheer();
  } else if (kind === EVENT.lostShift) sounds.gone();
  if (kind === EVENT.won || kind === EVENT.lostShift) {
    state = 'ending';
    endWait = 1.5;
  }
}

// ---- the thumb ----

let finger = -1;
let fingerX = 0;

canvas.addEventListener('pointerdown', (event) => {
  unlock();
  if (state === 'title') start(nextShift());
  if (state !== 'playing' || finger >= 0) return;
  finger = event.pointerId;
  fingerX = event.clientX;
  try {
    canvas.setPointerCapture(event.pointerId);
  } catch {
    // The finger is already gone.
  }
});
canvas.addEventListener('pointermove', (event) => {
  if (state !== 'playing') return;
  if (event.pointerType === 'mouse') {
    // With a mouse the squad simply walks to the pointer.
    const { left: edge, width } = frame.getBoundingClientRect();
    game.wantX = (event.clientX - edge - width / 2) * stage.metresPerPixel;
    if (Math.abs(event.movementX) > 2) hasDragged();
  } else if (event.pointerId === finger) {
    const moved = (event.clientX - fingerX) * stage.metresPerPixel;
    // A little further than the thumb, so both edges are easy to reach.
    game.wantX = Math.max(-ROAD.half, Math.min(ROAD.half, game.wantX + moved * 1.25));
    fingerX = event.clientX;
    if (Math.abs(game.wantX) > 0.7) hasDragged();
  }
});
const lift = (event: PointerEvent) => {
  if (event.pointerId === finger) finger = -1;
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('lostpointercapture', lift);
addEventListener('pointerdown', unlock);
addEventListener('contextmenu', (event) => event.preventDefault());

const keysDown = new Set<string>();
const readKeys = () => {
  const isLeft = keysDown.has('ArrowLeft') || keysDown.has('KeyA');
  const isRight = keysDown.has('ArrowRight') || keysDown.has('KeyD');
  heldKeys = Number(isRight) - Number(isLeft);
};
addEventListener('keydown', (event) => {
  unlock();
  if (event.repeat) return;
  if (event.code === 'KeyP' || event.code === 'Escape') {
    if (state === 'paused') resume();
    else pause();
    return;
  }
  const isOnButton = document.activeElement?.closest('button, input, a');
  if ((event.code === 'Enter' || event.code === 'Space') && !isOnButton && state !== 'playing') {
    document.querySelector<HTMLElement>('#screen .main')?.click();
    event.preventDefault();
    return;
  }
  keysDown.add(event.code);
  readKeys();
});
addEventListener('keyup', (event) => {
  keysDown.delete(event.code);
  readKeys();
});
addEventListener('blur', () => {
  keysDown.clear();
  readKeys();
});

find('#pause').addEventListener('click', () => {
  sounds.tap();
  pause();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  pause();
  suspend();
  flush();
});
addEventListener('pagehide', flush);
addEventListener('resize', resize);
onNewer(() => {
  setVolumes(save.music, save.effects);
  if (state === 'title') toTitle();
});

// ---- time ----

let last = performance.now();
let slowFrames = 0;
let frames = 0;
let drawn = 0;
let drawnSince = last;

/** Three slow seconds in a row, and the picture gets simpler. */
function watchSpeed(seconds: number): void {
  frames++;
  if (seconds > 0.024) slowFrames++;
  if (frames < 180) return;
  if (slowFrames > 90 && quality > 0 && !asked.has('quality')) {
    quality--;
    stage.setQuality(quality, isCalm);
  }
  frames = slowFrames = 0;
}

function tick(now: number): void {
  requestAnimationFrame(tick);
  const seconds = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  const isRunning = state === 'playing';
  if (isRunning) {
    if (heldKeys) {
      game.wantX = Math.max(-ROAD.half, Math.min(ROAD.half, game.wantX + heldKeys * 9 * seconds));
      hasDragged();
    }
    left += seconds;
    while (left >= STEP && state === 'playing') {
      left -= STEP;
      wasX = game.x;
      bot?.think();
      game.step();
      for (const event of game.events) handle(event);
    }
    streakLeft -= seconds;
    if (streakLeft <= 0) streak = 0;
    watchSpeed(seconds);
  } else if (state === 'ending') {
    endWait -= seconds;
    if (endWait <= 0) finish();
  }
  const between = isRunning ? left / STEP : 1;
  const isMoving = state !== 'paused';
  const isMarching = isRunning || state === 'title';
  stage.draw(game, wasX, between, isMoving ? seconds : 0, isMarching);
  if (isRunning || state === 'ending') drawNumbers(wasX + (game.x - wasX) * between);
  drawHints(isRunning ? game : null, seconds);
  playMusic(musicHeat());
  if (asked.has('stats')) drawStats(now);
}

function musicHeat(): number | null {
  if (state === 'title') return 0;
  if (state !== 'playing') return null;
  return game.boss >= 0 ? 1 : Math.min(0.9, game.foes / 90 + game.progress * 0.3);
}

function drawStats(now: number): void {
  drawn++;
  if (now - drawnSince < 1000) return;
  const { calls, triangles } = stage.renderer.info.render;
  stats.hidden = false;
  stats.textContent = `${Math.round((drawn * 1000) / (now - drawnSince))} fps, quality ${quality}, ${calls} calls, ${Math.round(triangles / 1000)}k triangles, ${game.foes} toys`;
  drawn = 0;
  drawnSince = now;
}

setVolumes(save.music, save.effects);
stage.setQuality(quality, isCalm);
resize();
if (asked.has('shift') || isStress) start(Number(asked.get('shift') ?? 1) - 1);
else toTitle();
requestAnimationFrame(tick);

/** For the browser tests. */
declare global {
  interface Window {
    __game: unknown;
  }
}
window.__game = {
  get state() {
    return state;
  },
  get game() {
    return game;
  },
  get quality() {
    return quality;
  },
  save,
  stage,
  start,
  finish,
  /** Plays on without drawing, up to this second of the shift. */
  skipTo(second: number) {
    while (game.time < second && game.outcome === 'playing') {
      bot?.think();
      game.step();
      for (const event of game.events) handle(event);
    }
    stage.effects.clear();
    tags.innerHTML = '';
    crateTags.clear();
  },
  road: GATES.speed,
};
