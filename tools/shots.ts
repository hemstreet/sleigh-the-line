// node tools/shots.ts [name...]: pictures of the built game in shots/. A bot plays up to the right second first.
import { mkdirSync } from 'node:fs';
import { openBrowser } from '../tests/page.ts';

type Shot = [name: string, shift: number, second: number, width?: number, height?: number];
const SHOTS: Shot[] = [
  ['title', 0, 0],
  ['gate', 1, 6.5],
  ['crowd', 1, 38],
  ['tools', 2, 31],
  ['crate', 3, 21],
  ['sled', 4, 28],
  ['giants', 5, 37],
  ['boss', 6, 47],
  ['small', 5, 47, 375, 553],
  ['wide', 4, 40, 1200, 800],
];
const wanted = process.argv.slice(2);
mkdirSync('shots', { recursive: true });
const { open, close, errors } = await openBrowser();
await Promise.all(
  SHOTS.filter(([name]) => !wanted.length || wanted.includes(name)).map(
    async ([name, shift, second, width = 390, height = 844]) => {
      const page = await open(
        shift ? `?shift=${shift}&seed=4&bot` : '',
        width,
        height,
        width < 500,
      );
      if (shift) await page.evaluate(`__game.skipTo(${second})`);
      await page.waitForTimeout(1400);
      await page.screenshot({ path: `shots/${name}.png` });
      await page.context().close();
    },
  ),
);
await close();
if (errors.length) console.log([...new Set(errors)].slice(0, 8).join('\n'));
