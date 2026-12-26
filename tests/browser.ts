// Plays the built page with real touches, a mouse and keys: npm run test:browser.
// One part alone: npm run test:part touch|mouse|save|end|speed. The parts run side by side, except for speed.
import type { Page } from 'playwright-core';
import { openBrowser } from './page.ts';

const { open, close, errors } = await openBrowser();
let failures = 0;
function ok(what: string, isTrue: unknown, more = ''): void {
  if (!isTrue) failures++;
  console.log(`${isTrue ? 'ok    ' : 'FAILED'} ${what}${more && ` (${more})`}`);
}
const get = <T>(page: Page, what: string) => page.evaluate(what) as Promise<T>;
const until = (page: Page, what: string, timeout = 20_000) =>
  page.waitForFunction(what, null, { timeout, polling: 30 }).then(
    () => true,
    () => false,
  );

/** Everything that can be tapped or read has to be inside the picture. */
const outside = (page: Page) =>
  get<string[]>(
    page,
    `[...document.querySelectorAll('#hud, #hud *, #screen > *, #screen button, #screen h2, #screen p, #count b, #hint')]
      .filter((one) => one.offsetParent && getComputedStyle(one).opacity !== '0')
      .filter((one) => { const r = one.getBoundingClientRect(), f = document.querySelector('#game').getBoundingClientRect();
        return one.id !== 'fill' && r.width > 0 && (r.left < f.left - 1 || r.right > f.right + 1 || r.top < -1 || r.bottom > innerHeight + 1) })
      .map((one) => one.id || one.className || one.tagName)`,
  );

async function touch(width: number, height: number): Promise<void> {
  const size = `${width}x${height}`;
  const page = await open('?seed=3', width, height);
  const line = await page.context().newCDPSession(page);
  const finger = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = height * 0.8) =>
    line.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
    });
  await page.waitForSelector('.main');
  ok(`${size}: the title fits`, (await outside(page)).length === 0, `${await outside(page)}`);
  await page.tap('.main');
  ok(`${size}: one tap starts the first shift`, await get(page, `__game.state === 'playing'`));
  await page.waitForTimeout(500);
  ok(
    `${size}: the first hint is about dragging`,
    await get(page, `!document.querySelector('#hand').hidden`),
  );
  // Which gate is better? Walk there with the thumb.
  const side = await get<number>(
    page,
    `__game.game.gates[0].count > __game.game.gates[1].count ? -1 : 1`,
  );
  await finger('touchStart', width / 2);
  for (let i = 1; i <= 8; i++) await finger('touchMove', width / 2 + side * i * width * 0.035);
  await page.waitForTimeout(400);
  ok(
    `${size}: a drag walks the squad to that side`,
    (await get<number>(page, '__game.game.x')) * side > 1,
  );
  await finger('touchEnd');
  ok(
    `${size}: the drag hint goes away`,
    await until(page, `document.querySelector('#hand').hidden`, 2000),
  );
  const joined = await until(page, `__game.game.gatesTaken === 1 && __game.game.squad >= 6`);
  ok(`${size}: the gate adds five elves`, joined);
  ok(
    `${size}: the number on screen agrees`,
    await until(
      page,
      `document.querySelector('#count b').textContent === String(__game.game.squad)`,
      1000,
    ),
  );
  ok(`${size}: they shoot by themselves`, await until(page, '__game.game.killed > 0'));
  ok(
    `${size}: nothing leaves the screen`,
    (await outside(page)).length === 0,
    `${await outside(page)}`,
  );
  await page.tap('#pause');
  const time = await get<number>(page, '__game.game.time');
  await page.waitForTimeout(400);
  const isStill = (await get<number>(page, '__game.game.time')) === time;
  ok(`${size}: pause stops time`, isStill && (await get(page, `__game.state === 'paused'`)));
  ok(`${size}: the pause sheet fits`, (await outside(page)).length === 0, `${await outside(page)}`);
  await page.tap('.main');
  await page.waitForTimeout(300);
  ok(`${size}: and it goes on`, (await get<number>(page, '__game.game.time')) > time);
  await page.context().close();
}

async function mouse(): Promise<void> {
  const page = await open('?seed=3&shift=2', 1200, 800, false);
  await page.mouse.move(600, 600);
  await page.mouse.move(760, 600, { steps: 5 });
  await page.waitForTimeout(500);
  ok('mouse: the squad walks to the pointer', (await get<number>(page, '__game.game.x')) > 1);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(700);
  await page.keyboard.up('ArrowLeft');
  ok('keys: the left arrow walks left', (await get<number>(page, '__game.game.x')) < -1);
  const tool = await get<number>(page, '__game.game.gates[0].tool');
  ok(
    'a tool gate gives everyone that tool',
    await until(page, `__game.game.gatesTaken === 1 && __game.game.tool === ${tool}`),
  );
  await page.keyboard.press('p');
  ok('keys: P pauses', await get(page, `__game.state === 'paused'`));
  await page.keyboard.press('p');
  ok('keys: P goes on', await get(page, `__game.state === 'playing'`));
  await page.evaluate(
    `Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))`,
  );
  ok('a hidden page pauses by itself', await get(page, `__game.state === 'paused'`));
  await page.context().close();
}

async function saving(): Promise<void> {
  const page = await open('?bot&seed=4');
  await page.tap('.main');
  await page.evaluate('__game.skipTo(200)');
  ok('a won shift shows its sheet', await until(page, `__game.state === 'ended'`));
  const stars = await get<number>(page, '__game.save.stars[0]');
  ok('stars are counted', stars >= 1, `${stars} stars`);
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'shots/won.png' });
  ok('the end sheet fits', (await outside(page)).length === 0, `${await outside(page)}`);
  await page.reload();
  await page.waitForSelector('.shifts');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'shots/title-later.png' });
  ok(
    'stars are still there after a reload',
    (await get<number>(page, '__game.save.stars[0]')) === stars,
  );
  ok(
    'the second shift is open and chosen',
    await get(page, `document.querySelector('[data-shift="1"]').ariaPressed === 'true'`),
  );
  ok('the third is locked', await get(page, `document.querySelector('[data-shift="2"]').disabled`));
  await page.evaluate(
    `localStorage.setItem('sth.line.save', '{"at":5,"data":{"stars":"x","best":-4,"seen":7}}')`,
  );
  await page.reload();
  ok(
    'a damaged save does not break the page',
    await until(page, `document.querySelector('.main') && __game.save.stars.length === 6`),
  );
  await page.context().close();
}

async function ends(): Promise<void> {
  const page = await open('?seed=2&shift=1', 375, 553);
  for (let i = 0; i < 2; i++) {
    await page.evaluate('__game.skipTo(300)');
    await until(page, `__game.state === 'ended'`);
    if (i === 1) {
      await page.waitForTimeout(400);
      await page.screenshot({ path: 'shots/lost.png' });
      ok(
        'small screen: the lost sheet fits',
        (await outside(page)).length === 0,
        `${await outside(page)}`,
      );
    }
    await page.tap('.main');
  }
  ok(
    'after two losses the agency sends elves',
    (await get<number>(page, '__game.game.squad')) === 5,
  );
  await page.context().close();
  // The boss, from his arrival to his end.
  const review = await open('?seed=4&shift=6&bot');
  await review.evaluate('__game.skipTo(44)');
  ok(
    'the boss has the bar',
    await until(review, `document.querySelector('#track').classList.contains('boss')`, 3000),
  );
  await review.evaluate('__game.skipTo(300)');
  ok('the last shift can be won', await get(review, `__game.game.outcome === 'won'`));
  ok(
    'and overtime comes next',
    await until(review, `document.querySelector('#screen .main')?.textContent === 'Work overtime'`),
  );
  await review.tap('.main');
  await review.evaluate('__game.skipTo(74)');
  ok(
    'the boss comes back in overtime',
    (await until(review, `__game.game.boss >= 0 || __game.game.time > 85`, 14_000)) &&
      (await get(review, '__game.game.boss >= 0')),
  );
  await review.context().close();
}

async function speed(): Promise<void> {
  const page = await open('?stress&quality=2');
  await page.waitForTimeout(1500);
  const times = await get<number[]>(
    page,
    `new Promise((done) => { const list = []; let last = performance.now();
      const next = (now) => { list.push(now - last); last = now; list.length < 300 ? requestAnimationFrame(next) : done(list) };
      requestAnimationFrame(next) })`,
  );
  const toys = await get<number>(page, '__game.game.foes');
  await page.screenshot({ path: 'shots/stress.png' });
  times.sort((a, b) => a - b);
  ok(
    'a full road stays smooth on this computer',
    times[285] < 20,
    `${toys} toys, 95% of frames under ${times[285].toFixed(1)} ms`,
  );
  await page.context().close();
}

const parts: Record<string, () => Promise<unknown>> = {
  touch: () => Promise.all([touch(375, 553), touch(390, 844), touch(430, 932)]),
  mouse,
  save: saving,
  end: ends,
};
const wanted = process.argv[2];
if (wanted !== 'speed') {
  await Promise.all(
    Object.entries(parts).map(([name, run]) => (!wanted || wanted === name ? run() : null)),
  );
}
// Alone, or the others would slow it down.
if (!wanted || wanted === 'speed') await speed();
ok(
  'no errors and no missing files',
  errors.length === 0,
  [...new Set(errors)].slice(0, 4).join('; '),
);
await close();
console.log(failures ? `${failures} failed` : 'All fine');
process.exitCode = failures ? 1 : 0;
