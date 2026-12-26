// node tools/preview.ts: the picture for links and the README, public/preview.jpg. Build first.
import { openBrowser } from '../tests/page.ts';

const { open, close } = await openBrowser();
const page = await open('?shift=5&seed=4&bot&quality=2', 1200, 630, false);
await page.addStyleTag({
  content: '#game{width:100vw!important} #hud,#count,#hint,#hand,.tag{display:none!important}',
});
await page.evaluate(
  `window.dispatchEvent(new Event('resize')); __game.skipTo(${process.argv[2] ?? 48})`,
);
await page.waitForTimeout(1500);
await page.evaluate(`(() => { const logo = document.createElement('h1'); logo.id = 'logo';
  logo.style.cssText = 'position:absolute;left:36px;top:26px;font-size:92px;z-index:9';
  logo.innerHTML = '<small style="font-size:48px">Sleigh the</small>Line'; document.querySelector('#game').append(logo) })()`);
await page.screenshot({ path: 'public/preview.jpg', type: 'jpeg', quality: 86 });
await close();
