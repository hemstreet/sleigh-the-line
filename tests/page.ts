// Serves the built game from a sub-path, like GitHub Pages does, and opens it in a hidden Chrome without sound.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { chromium, type Page } from 'playwright-core';

const root = new URL('..', import.meta.url).pathname;
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
};
const BASE = '/some/sub/path/';

export async function openBrowser() {
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url!, 'http://x');
    try {
      if (!pathname.startsWith(BASE)) throw new Error('outside');
      const name = pathname.slice(BASE.length) || 'index.html';
      const data = readFileSync(join(root, 'dist', name));
      const type = TYPES[extname(name)] ?? 'application/octet-stream';
      response.writeHead(200, { 'content-type': type }).end(data);
    } catch {
      response.writeHead(404).end();
    }
  }).listen(0, '127.0.0.1');
  await new Promise((done) => server.once('listening', done));
  const { port } = server.address() as { port: number };
  // URL=https://... tests a page that is already on the web.
  const url = process.env.URL ?? `http://127.0.0.1:${port}${BASE}`;
  const browser = await chromium.launch({
    headless: true,
    channel: 'chrome',
    args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'],
  });
  const errors: string[] = [];
  const open = async (query = '', width = 390, height = 844, isTouch = true): Promise<Page> => {
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 2,
      hasTouch: isTouch,
      isMobile: isTouch,
    });
    const page = await context.newPage();
    page.on('pageerror', ({ message }) => errors.push(message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('response', (response) => {
      if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
    });
    await page.goto(url + query);
    return page;
  };
  const close = async () => {
    await browser.close();
    server.close();
  };
  return { open, close, errors };
}
